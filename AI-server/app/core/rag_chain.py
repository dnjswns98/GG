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


    def _extract_genre_keywords(self, query: str) -> List[str]:
        """쿼리에서 장르 키워드 추출"""
        # 장르 매핑 (한글/영문/약어 모두 지원)
        genre_map = {
            # FPS 관련
            "fps": ["FPS", "First-Person Shooter", "Shooter"],
            "슈팅": ["FPS", "Shooter", "Shoot 'Em Up"],
            "총": ["FPS", "Shooter"],

            # RPG 관련
            "rpg": ["RPG", "Role-Playing"],
            "롤플레잉": ["RPG", "Role-Playing"],

            # 액션 관련
            "액션": ["Action"],
            "action": ["Action"],

            # 전략 관련
            "전략": ["Strategy"],
            "strategy": ["Strategy"],
            "rts": ["Strategy", "RTS"],

            # 시뮬레이션 관련
            "시뮬레이션": ["Simulation"],
            "simulation": ["Simulation"],
            "sim": ["Simulation"],

            # 어드벤처 관련
            "어드벤처": ["Adventure"],
            "adventure": ["Adventure"],
            "탐험": ["Adventure"],

            # 퍼즐 관련
            "퍼즐": ["Puzzle"],
            "puzzle": ["Puzzle"],

            # 레이싱 관련
            "레이싱": ["Racing"],
            "racing": ["Racing"],
            "드라이빙": ["Racing", "Driving"],

            # 스포츠 관련
            "스포츠": ["Sports"],
            "sports": ["Sports"],

            # 인디 관련
            "인디": ["Indie"],
            "indie": ["Indie"],

            # 공포 관련
            "공포": ["Horror"],
            "호러": ["Horror"],
            "horror": ["Horror"],

            # 멀티플레이어 관련
            "멀티": ["Multiplayer", "Co-op"],
            "협동": ["Co-op", "Multiplayer"],
            "coop": ["Co-op"],
            "multiplayer": ["Multiplayer"],
        }

        query_lower = query.lower()
        extracted = []

        # 장르 키워드 찾기
        for keyword, genres in genre_map.items():
            if keyword in query_lower:
                extracted.extend(genres)

        # 중복 제거
        return list(set(extracted))


    def _clean_query(self, query: str, genre_keywords: List[str]) -> str:
        """불필요한 단어 제거 (추천해줘, 알려줘 등)"""
        # 제거할 불필요한 단어들
        stopwords = [
            "추천해줘", "추천해", "추천", "알려줘", "알려", 
            "찾아줘", "찾아", "보여줘", "보여",
            "최고의", "좋은", "재미있는", "인기있는",
            "게임", "game"
        ]

        cleaned = query.lower()

        # 불필요한 단어 제거
        for word in stopwords:
            cleaned = cleaned.replace(word, " ")

        # 이미 추출된 장르 키워드 제거 (중복 방지)
        for genre in genre_keywords:
            cleaned = cleaned.replace(genre.lower(), " ")

        # 공백 정리
        cleaned = " ".join(cleaned.split()).strip()

        return cleaned if cleaned else query  # 빈 문자열이면 원본 반환

    def search_bm25(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """개선된 BM25 검색 - 장르 키워드 추출 및 가중치 적용"""
        try:
            # 1. 장르 키워드 추출
            genre_keywords = self._extract_genre_keywords(query)

            # 2. 불필요한 단어 제거
            cleaned_query = self._clean_query(query, genre_keywords)

            logger.info(f"Original query: {query}")
            logger.info(f"Extracted genres: {genre_keywords}")
            logger.info(f"Cleaned query: {cleaned_query}")

            # 3. Compound 쿼리 구성
            should_clauses = []

            # 3-1. 장르 정확 매칭 (가장 높은 가중치)
            if genre_keywords:
                should_clauses.append({
                    "text": {
                        "query": " ".join(genre_keywords),
                        "path": "metadata.genres",
                        "score": {"boost": {"value": 10.0}}  # 장르 매칭에 10배 가중치
                    }
                })

                # 태그에서도 장르 검색 (보조)
                should_clauses.append({
                    "text": {
                        "query": " ".join(genre_keywords),
                        "path": "text_content",
                        "score": {"boost": {"value": 3.0}}  # 태그 매칭에 3배 가중치
                    }
                })

            # 3-2. 정제된 쿼리로 text_content 검색 (중간 가중치)
            if cleaned_query:
                should_clauses.append({
                    "text": {
                        "query": cleaned_query,
                        "path": "text_content",
                        "score": {"boost": {"value": 2.0}}
                    }
                })

            # 3-3. 게임 이름 검색 (낮은 가중치)
            # 이름에 "최고의" 같은 단어가 있어도 낮은 점수
            should_clauses.append({
                "text": {
                    "query": query,
                    "path": "name",
                    "score": {"boost": {"value": 1.0}}  # 기본 가중치
                }
            })

            # 4. 검색 실행
            pipeline = [
                {
                    "$search": {
                        "index": settings.text_search_index,
                        "compound": {
                            "should": should_clauses,
                            "minimumShouldMatch": 1  # 최소 1개 조건 매칭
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
            logger.info(f"BM25 search found {len(results)} results")

            # 결과 로깅 (디버깅용)
            for idx, r in enumerate(results[:5], 1):
                logger.debug(f"  {idx}. {r.get('name')} - Score: {r.get('score'):.2f}, Genres: {r.get('metadata', {}).get('genres', [])}")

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
        """RRF를 사용한 Hybrid Search"""
        k = settings.rrf_k

        # BM25 검색
        bm25_results = self.search_bm25(query, limit=limit * 4)

        # Vector 검색
        vector_docs = self.search_vector(query, limit=limit * 4)

        # RRF 점수 계산
        rrf_scores = {}

        # BM25 결과의 순위 점수
        for rank, result in enumerate(bm25_results, 1):
            game_id = result.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)

        # Vector 결과의 순위 점수
        for rank, doc in enumerate(vector_docs, 1):
            game_id = doc.metadata.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)

        # 정렬 및 반환
        sorted_game_ids = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)[:limit]

        # 상세 정보 조회
        game_ids = [g[0] for g in sorted_game_ids]
        results = list(self.collection.find({"game_id": {"$in": game_ids}}))

        # 순서 정렬
        results_sorted = []
        for game_id in game_ids:
            for result in results:
                if result.get("game_id") == game_id:
                    result["search_score"] = rrf_scores[game_id]
                    results_sorted.append(result)
                    break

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