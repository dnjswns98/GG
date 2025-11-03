from typing import List, Dict, Any
from pymongo import MongoClient
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.embeddings import Embeddings
from langchain_core.documents import Document
from sentence_transformers import SentenceTransformer
from app.core.config import settings
from app.core.database import get_sync_collection
from loguru import logger
import httpx
import json


class LocalEmbeddings(Embeddings):
    """로컬 sentence-transformers 임베딩 래퍼"""

    def __init__(self, model_name: str = "intfloat/multilingual-e5-small"):
        self.model = SentenceTransformer(model_name)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """여러 문서 임베딩"""
        embeddings = self.model.encode(texts, convert_to_tensor=False)
        return embeddings.tolist()

    def embed_query(self, text: str) -> List[float]:
        """단일 쿼리 임베딩"""
        embedding = self.model.encode(text, convert_to_tensor=False)
        return embedding.tolist()


class GameRecommendationRAG:
    """게임 추천 RAG 시스템"""

    def __init__(self):
        # MongoDB 컬렉션 (동기)
        self.collection = get_sync_collection()

        # 로컬 임베딩 모델
        logger.info(f"Loading embedding model: {settings.embedding_model}")
        self.embeddings = LocalEmbeddings(model_name=settings.embedding_model)
        logger.info(f"✓ Embedding model loaded (dimension: {settings.embedding_dimension})")

        # Vector Store
        self.vector_store = MongoDBAtlasVectorSearch(
            collection=self.collection,
            embedding=self.embeddings,
            index_name=settings.vector_search_index,
            embedding_key="embedding",
            text_key="text_content"
        )

        # System Prompt
        self.system_prompt = """당신은 전문 게임 추천 AI입니다. 사용자의 요청에 맞는 게임을 추천해주세요.

        제공된 게임 정보를 바탕으로:
        1. 사용자 요청과 가장 관련 있는 게임을 우선 추천
        2. 게임의 장르, 카테고리, 태그, 설명, 평점, 메타크리틱을 고려
        3. 추천 이유를 구체적으로 설명
        4. 3개 이상의 게임을 추천해주세요

        답변 형식:
        - 간결하고 읽기 쉽게 작성
        - 각 게임마다 1-2줄의 추천 이유 제공"""

    def search_bm25(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """BM25 기반 Full-Text Search"""
        try:
            pipeline = [
                {
                    "$search": {
                        "index": settings.text_search_index,
                        "text": {
                            "query": query,
                            "path": ["name", "text_content"]
                        }
                    }
                },
                {"$limit": limit},
                {
                    "$project": {
                        "game_id": 1,
                        "name": 1,
                        "descriptions": 1,
                        "metadata.genres": 1,
                        "metadata.categories": 1,
                        "metadata.tags": 1,
                        "ratings": 1,
                        "score": {"$meta": "searchScore"}
                    }
                }
            ]
            results = list(self.collection.aggregate(pipeline))
            logger.info(f"BM25 search found {len(results)} results for: {query}")
            return results
        except Exception as e:
            logger.error(f"BM25 search failed: {e}")
            return []

    def search_vector(self, query: str, limit: int = 10) -> List[Document]:
        """Vector Search"""
        try:
            docs = self.vector_store.similarity_search(query, k=limit)
            logger.info(f"Vector search found {len(docs)} results for: {query}")
            return docs
        except Exception as e:
            logger.error(f"Vector search failed: {e}")
            return []

    def hybrid_search(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """Hybrid Search (BM25 + Vector Search)"""
        alpha = settings.hybrid_search_alpha

        # BM25 검색
        bm25_results = self.search_bm25(query, limit=limit * 2)
        bm25_scores = {
            r.get("game_id"): r.get("score", 0) * alpha 
            for r in bm25_results
        }

        # Vector 검색
        vector_docs = self.search_vector(query, limit=limit * 2)
        vector_scores = {}
        vector_data = {}

        for idx, doc in enumerate(vector_docs):
            game_id = doc.metadata.get("game_id")
            if game_id:
                # Vector search score (normalized by rank)
                score = (1.0 - (idx / len(vector_docs))) * (1 - alpha)
                vector_scores[game_id] = score
                vector_data[game_id] = doc

        # 스코어 결합
        all_game_ids = set(bm25_scores.keys()) | set(vector_scores.keys())
        combined_scores = {}

        for game_id in all_game_ids:
            combined_scores[game_id] = (
                bm25_scores.get(game_id, 0) + 
                vector_scores.get(game_id, 0)
            )

        # 정렬 및 상위 결과 반환
        sorted_game_ids = sorted(
            combined_scores.items(), 
            key=lambda x: x[1], 
            reverse=True
        )[:limit]

        # 상세 정보 조회
        game_ids = [g[0] for g in sorted_game_ids]
        results = list(self.collection.find({"game_id": {"$in": game_ids}}))

        # 스코어 순서대로 정렬
        results_sorted = []
        for game_id in game_ids:
            for result in results:
                if result.get("game_id") == game_id:
                    result["search_score"] = combined_scores[game_id]
                    results_sorted.append(result)
                    break

        logger.info(f"Hybrid search found {len(results_sorted)} results")
        return results_sorted

    def format_context(self, games: List[Dict[str, Any]]) -> str:
        """검색 결과를 컨텍스트 텍스트로 변환"""
        context_parts = []

        for idx, game in enumerate(games, 1):
            game_info = f"""
            [게임 {idx}]
            - 이름: {game.get('name', 'Unknown')}
            - 장르: {', '.join(game.get('metadata', {}).get('genres', []))}
            - 카테고리: {', '.join(game.get('metadata', {}).get('categories', []))}
            - 태그: {', '.join(game.get('metadata', {}).get('tags', {}).keys())}
            - 설명: {game.get('descriptions', {}).get('short', 'N/A')[:200]}
            - 평점: 긍정 {game.get('ratings', {}).get('positive', 0)}, 부정 {game.get('ratings', {}).get('negative', 0)}
            - 메타크리틱: {game.get('ratings', {}).get('metacritic_score', 'N/A')}
            """
            context_parts.append(game_info.strip())

        return "\n\n".join(context_parts)

    async def recommend_games(self, query: str) -> Dict[str, Any]:
        relevant_games = self.hybrid_search(query, limit=settings.retriever_k)

        if not relevant_games:
            return {
                "answer": "관련 게임을 찾을 수 없습니다.",
                "source_games": []
            }

        context = self.format_context(relevant_games)

        # 프롬프트 구성
        full_prompt = f"""{self.system_prompt}

참고할 게임 정보:
{context}

사용자 질문: {query}

답변:"""

        # 로컬 LLM 서버로 요청
        llm_body = {
            "model": settings.llm_model_name,
            "messages": [
                {"role": "user", "content": full_prompt}
            ],
            "temperature": settings.llm_temperature,
            "stream": False,
        }

        async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
            try:
                response = await client.post(str(settings.llm_endpoint), json=llm_body)
                response.raise_for_status()
                data = response.json()

                # OpenAI 호환 형식에서 응답 추출
                if "choices" in data and len(data["choices"]) > 0:
                    answer = data["choices"][0].get("message", {}).get("content", "")
                else:
                    answer = "LLM 응답을 파싱할 수 없습니다."
            except Exception as e:
                logger.error(f"LLM request failed: {e}")
                answer = f"오류 발생: {str(e)}"

        return {
            "answer": answer,
            "source_games": [
                {
                    "game_id": game.get("game_id"),
                    "name": game.get("name"),
                    "genres": game.get("metadata", {}).get("genres", []),
                    "score": game.get("search_score", 0)
                }
                for game in relevant_games
            ]
        }


# 싱글톤 인스턴스
_rag_instance = None


def get_rag_chain() -> GameRecommendationRAG:
    """RAG 인스턴스 반환"""
    global _rag_instance
    if _rag_instance is None:
        _rag_instance = GameRecommendationRAG()
        logger.info("RAG chain initialized")
    return _rag_instance