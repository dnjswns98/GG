from typing import List, Dict, Any, Optional
from pymongo import MongoClient
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.embeddings import Embeddings
from langchain_core.documents import Document
from sentence_transformers import SentenceTransformer
from app.core.config import settings
from app.core.database import get_sync_collection
from app.core.user_games_service import user_games_service
from loguru import logger
import httpx
import json
import time
from functools  import wraps
import asyncio

def log_timing(operation_name: str):
    """함수 실행 시간을 로깅하는 데코레이터"""
    def decorator(func):
        @wraps(func)
        async def async_wrapper(*args, **kwargs):
            start_time = time.time()
            logger.debug(f"[TIMING] {operation_name} - START")
            try:
                result = await func(*args, **kwargs)
                elapsed = time.time() - start_time
                logger.info(f"[TIMING] {operation_name} - COMPLETED in {elapsed:.3f}s")
                return result
            except Exception as e:
                elapsed = time.time() - start_time
                logger.error(f"[TIMING] {operation_name} - FAILED after {elapsed:.3f}s: {e}")
                raise

        @wraps(func)
        def sync_wrapper(*args, **kwargs):
            start_time = time.time()
            logger.debug(f"[TIMING] {operation_name} - START")
            try:
                result = func(*args, **kwargs)
                elapsed = time.time() - start_time
                logger.info(f"[TIMING] {operation_name} - COMPLETED in {elapsed:.3f}s")
                return result
            except Exception as e:
                elapsed = time.time() - start_time
                logger.error(f"[TIMING] {operation_name} - FAILED after {elapsed:.3f}s: {e}")
                raise

        return async_wrapper if asyncio.iscoroutinefunction(func) else sync_wrapper
    return decorator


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
        2. 제공하는 사용자 정보를 참고하여 추천
        3. 게임의 장르, 카테고리, 태그, 설명, 평점, 메타크리틱을 고려
        4. 추천 이유를 구체적으로 설명
        5. 3개 이상의 게임을 추천해주세요
        

        답변 형식:
        - 간결하고 읽기 쉽게 작성
        - 각 게임마다 1-2줄의 추천 이유 제공
        - 특수문자를 사용하지 않기"""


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


    def search_vector(self, query: str, limit: int = 10) -> List[Document]:
        """Vector Search"""

        start_time = time.time()
        logger.debug(f"[TIMING] Vector Search - START (query: {query[:50]})")

        try:
            docs = self.vector_store.similarity_search(query, k=limit)
            elapsed = time.time() - start_time
            logger.info(f"[TIMING] Vector Search - COMPLETED in {elapsed:.3f}s ({len(docs)} results)")
            return docs
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"[TIMING] Vector Search - FAILED after {elapsed:.3f}s: {e}")
            return []




    def format_context(self, games: List[Dict[str, Any]]) -> str:
        """검색 결과를 컨텍스트 텍스트로 변환"""

        start_time = time.time()
        logger.debug(f"[TIMING] Context Formatting - START ({len(games)} games)")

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

        elapsed = time.time() - start_time
        logger.info(f"[TIMING] Context Formatting - COMPLETED in {elapsed:.3f}s")

        return "\n\n".join(context_parts)

    def format_user_games_context(self, user_games: Dict[str, Any]) -> str:
        """사용자 게임 정보를 컨텍스트로 포맷팅 (선호도 포함)"""
        owned = user_games.get("owned_games", [])
        wishlist = user_games.get("wishlist", [])
        preferences = user_games.get("preferences", {})

        top_genres = preferences.get("top_genres", [])
        top_tags = preferences.get("top_tags", [])

        context_parts = []

        # 선호 장르 및 태그 정보 (최우선 표시)
        if top_genres or top_tags:
            context_parts.append("=== 사용자 선호 정보 ===")
            if top_genres:
                context_parts.append(f"선호 장르: {', '.join(top_genres)}")
            if top_tags:
                context_parts.append(f"선호 태그: {', '.join(top_tags)}")
            context_parts.append("")  # 빈 줄 추가

        # 라이브러리 정보
        if owned:
            context_parts.append("=== 사용자가 소유한 게임 ===")
            for game in owned[:10]:  # 최대 10개
                playtime = game.get("playtime_forever", 0) // 60  # 시간 단위
                genres = ", ".join(game.get("metadata", {}).get("genres", []))
                context_parts.append(
                    f"- {game.get('name')} (플레이 시간: {playtime}시간, 장르: {genres})"
                )

        # 위시리스트 정보
        if wishlist:
            context_parts.append("\n=== 사용자의 위시리스트 ===")
            for game in wishlist[:10]:  # 최대 10개
                genres = ", ".join(game.get("metadata", {}).get("genres", []))
                context_parts.append(
                    f"- {game.get('name')} (장르: {genres})"
                )

        return "\n".join(context_parts) if context_parts else ""
    
    def search_bm25_with_preferences(
        self, 
        query: str, 
        user_preferences: Optional[Dict[str, List[str]]] = None,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        """
        사용자 선호도를 반영한 BM25 검색
        소유 게임과 위시리스트의 상위 장르/태그를 검색어에 추가
        """
        start_time = time.time()
        logger.debug(f"[TIMING] BM25 Search with Preferences - START")

        try:
            # 1. 장르 키워드 추출 (기존 로직)
            genre_keywords = self._extract_genre_keywords(query)

            # 2. 사용자 선호 장르/태그 추가
            if user_preferences:
                top_genres = user_preferences.get("top_genres", [])
                top_tags = user_preferences.get("top_tags", [])

                # 중복 제거하며 추가
                genre_keywords.extend([g for g in top_genres if g not in genre_keywords])

                logger.info(f"User preferences added - Genres: {top_genres}, Tags: {top_tags}")

            # 3. 불필요한 단어 제거
            cleaned_query = self._clean_query(query, genre_keywords)

            logger.info(f"Original query: {query}")
            logger.info(f"Final genre keywords: {genre_keywords}")
            logger.info(f"Cleaned query: {cleaned_query}")

            # 4. Compound 쿼리 구성
            should_clauses = []

            # 4-1. 장르 정확 매칭 (가장 높은 가중치)
            if genre_keywords:
                should_clauses.append({
                    "text": {
                        "query": " ".join(genre_keywords),
                        "path": "metadata.genres",
                        "score": {"boost": {"value": 10.0}}
                    }
                })

            # 4-2. 사용자 선호 태그 매칭 (높은 가중치)
            if user_preferences and user_preferences.get("top_tags"):
                should_clauses.append({
                    "text": {
                        "query": " ".join(user_preferences["top_tags"]),
                        "path": "text_content",
                        "score": {"boost": {"value": 5.0}}  # 태그에 높은 가중치
                    }
                })

            # 4-3. 정제된 쿼리로 text_content 검색
            if cleaned_query:
                should_clauses.append({
                    "text": {
                        "query": cleaned_query,
                        "path": "text_content",
                        "score": {"boost": {"value": 2.0}}
                    }
                })

            # 4-4. 게임 이름 검색
            should_clauses.append({
                "text": {
                    "query": query,
                    "path": "name",
                    "score": {"boost": {"value": 1.0}}
                }
            })

            # 5. 검색 실행
            pipeline = [
                {
                    "$search": {
                        "index": settings.text_search_index,
                        "compound": {
                            "should": should_clauses,
                            "minimumShouldMatch": 1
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
            elapsed = time.time() - start_time
            logger.info(f"[TIMING] BM25 Search with Preferences - COMPLETED in {elapsed:.3f}s ({len(results)} results)")

            return results

        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"[TIMING] BM25 Search with Preferences - FAILED after {elapsed:.3f}s: {e}")
            return []

    
    def hybrid_search_with_user(
        self, 
        query: str, 
        user_preferences: Optional[Dict[str, List[str]]] = None,
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        """사용자 선호도를 반영한 Hybrid Search"""
        start_time = time.time()
        logger.debug(f"[TIMING] Hybrid Search with User Preferences - START")

        k = settings.rrf_k

        # BM25 검색 (사용자 선호도 반영)
        bm25_results = self.search_bm25_with_preferences(query, user_preferences, limit=limit * 4)

        # Vector 검색
        vector_docs = self.search_vector(query, limit=limit * 4)

        # RRF 점수 계산
        rrf_scores = {}

        for rank, result in enumerate(bm25_results, 1):
            game_id = result.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)

        for rank, doc in enumerate(vector_docs, 1):
            game_id = doc.metadata.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)

        # 정렬 및 결과 조회
        sorted_game_ids = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)[:limit]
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

        elapsed = time.time() - start_time
        logger.info(f"[TIMING] Hybrid Search with User Preferences - COMPLETED in {elapsed:.3f}s")

        return results_sorted
    
    
    async def recommend_games(self, query: str, user_id: Optional[str] = None) -> Dict[str, Any]:
        """게임 추천 (사용자 맞춤형)"""
        start_time = time.time()
        logger.info(f"[TIMING] Recommend Games - START (query: {query[:50]})")

        # 1. 사용자 게임 정보 및 선호도 조회
        user_context = ""
        user_preferences = None

        if user_id:
            try:
                user_games = await user_games_service.get_user_all_games(user_id)
                user_context = self.format_user_games_context(user_games)
                user_preferences = user_games.get("preferences")
                logger.info(f"Added user {user_id} context with preferences")
            except Exception as e:
                logger.warning(f"Could not load user games: {e}")

        # 2. 선호도를 반영한 검색 수행 (asyncio.to_thread로 블로킹 방지)
        relevant_games = await asyncio.to_thread(
            self.hybrid_search_with_user,
            query, 
            user_preferences=user_preferences,
            limit=settings.retriever_k
        )

        if not relevant_games:
            elapsed = time.time() - start_time
            logger.warning(f"[TIMING] Recommend Games - NO RESULTS in {elapsed:.3f}s")
            return {
                "answer": "관련 게임을 찾을 수 없습니다.",
                "source_games": []
            }

        context = self.format_context(relevant_games)

        # 3. 프롬프트 구성
        full_prompt = f"""{self.system_prompt}

유저가 선호하는 장르 및 태그 : {user_context}

참고할 게임 정보:
{context}

사용자 질문: {query}

답변:"""

        # 4. LLM 호출
        llm_start = time.time()
        logger.debug(f"[TIMING] LLM Request - START")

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

                if "choices" in data and len(data["choices"]) > 0:
                    answer = data["choices"][0].get("message", {}).get("content", "")
                else:
                    answer = "LLM 응답을 파싱할 수 없습니다."

                llm_elapsed = time.time() - llm_start
                logger.info(f"[TIMING] LLM Request - COMPLETED in {llm_elapsed:.3f}s")

            except Exception as e:
                llm_elapsed = time.time() - llm_start
                logger.error(f"[TIMING] LLM Request - FAILED after {llm_elapsed:.3f}s: {e}")
                answer = f"오류 발생: {str(e)}"

        elapsed = time.time() - start_time
        logger.info(f"[TIMING] Recommend Games - COMPLETED in {elapsed:.3f}s")

        return {
            "answer": answer,
            "source_games": [
                {
                    "name": game.get("name", "Unknown"),
                    "url": f"https://goodgamefinder.xyz/game/{game.get('game_id', 0)}"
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