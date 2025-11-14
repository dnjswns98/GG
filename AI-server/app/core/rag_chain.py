from typing import Dict, Any, Optional, AsyncGenerator
from pymongo.collection import Collection
from langchain_mongodb import MongoDBAtlasVectorSearch
from app.core.config import settings
from app.core.database import get_sync_collection
from app.core.embeddings.local_embeddings import LocalEmbeddings
from app.core.search.vector_search import VectorSearchService
from app.core.search.bm25_search import BM25SearchService
from app.core.search.hybrid_search import HybridSearchService
from app.core.formatting.context_formatter import GameContextFormatter
from app.core.formatting.user_context_formatter import UserContextFormatter
from app.core.prompts.prompt_templates import PromptTemplates
from app.core.llm.llm_client import LLMClient
from app.services.intent_classifier import IntentClassifier, IntentType
from app.services.search_strategy import get_search_strategy
from app.core.user_games_service import user_games_service
from app.core.chat_memory import get_memory_manager
from app.core.metrics import (
    intent_classification_total,
    game_recommendations_total,
    game_recommendations_no_results,
    invalid_query_total
)
from loguru import logger
import time


class GameRecommendationRAG:
    """게임 추천 RAG 시스템 (오케스트레이션)"""
    
    def __init__(self):
        self.collection: Collection = get_sync_collection()
        
        logger.info(f"Loading embedding model: {settings.embedding_model}")
        self.embeddings = LocalEmbeddings(model_name=settings.embedding_model)
        logger.info(f"✓ Embedding model loaded")
        
        self.vector_store = MongoDBAtlasVectorSearch(
            collection=self.collection,
            embedding=self.embeddings,
            index_name=settings.vector_search_index,
            embedding_key="embedding",
            text_key="text_content"
        )
        
        self.vector_search = VectorSearchService(self.vector_store)
        self.bm25_search = BM25SearchService(self.collection)
        self.hybrid_search = HybridSearchService(
            self.vector_search,
            self.bm25_search,
            self.collection
        )
        
        self.llm_client = LLMClient()
        self.game_formatter = GameContextFormatter()
        self.user_formatter = UserContextFormatter()
        self.memory_manager = get_memory_manager()
        logger.info("✓ Chat memory manager loaded")
    
    def search_vector(self, query: str, limit: int = 10):
        """Vector Search (하위 호환성 유지)"""
        return self.vector_search.search(query, limit)
    
    def search_bm25_with_preferences(self, query: str, user_preferences: Optional[Dict] = None, limit: int = 10):
        """BM25 Search (하위 호환성 유지)"""
        return self.bm25_search.search_with_preferences(query, user_preferences, limit)
    
    def hybrid_search_with_user(self, query: str, user_preferences: Optional[Dict] = None, limit: int = 5):
        """Hybrid Search (하위 호환성 유지)"""
        return self.hybrid_search.search(query, user_preferences, limit)
    
    def format_context(self, games):
        """게임 정보 포맷팅 (하위 호환성 유지)"""
        return self.game_formatter.format(games)
    
    def format_user_games_context(self, user_games):
        """사용자 정보 포맷팅 (하위 호환성 유지)"""
        return self.user_formatter.format(user_games)
    
    async def recommend_games(
        self,
        query: str,
        user_id: Optional[str] = None,
        stream: bool = False
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """게임 추천 메인 로직 (스트리밍 지원)"""
        start_time = time.time()
        logger.info(f"[RAG] Recommend START (stream={stream}) - query: {query[:50]}")
        
        # 사용자 ID 문자열 변환 (세션 키로 사용)
        user_session_id = str(user_id) if user_id else "anonymous"
        
        # 1. 대화 기록 로드
        chat_history = self.memory_manager.format_history_for_prompt(user_session_id)
        logger.info(f"[RAG] Loaded chat history for user: {user_session_id} ({len(chat_history)} chars)")
        
        # 2. 사용자 메시지 저장
        self.memory_manager.add_user_message(user_session_id, query)
        
        intent = IntentClassifier.classify(query, user_id)
        intent_classification_total.labels(intent_type=intent.value).inc()
        logger.info(f"✓ Intent: {intent.value}")
        
        # 무효 입력 조기 반환
        if intent == IntentType.INVALID:
            invalid_query_total.inc()
            self.memory_manager.clear_session(user_session_id)
            elapsed = time.time() - start_time
            logger.warning(f"[RAG] Invalid query rejected - COMPLETED in {elapsed:.3f}s")
            
            error_msg = "질문을 이해할 수 없습니다. 게임 관련 질문을 구체적으로 입력해주세요. 예: 'FPS 게임 추천', '요즘 인기 게임', '발할라 어때?'"
            if stream:
                yield {
                    "type": "error",
                    "data": {"message": error_msg}
                }
            else:
                yield {
                    "answer": error_msg,
                    "source_games": [],
                    "invalid_query": True
                }
            return
        
        strategy = get_search_strategy(intent)
        user_id_int = self._parse_user_id(user_id)
        search_result = await strategy.search(query, user_id_int, self)
        
        # 딕셔너리 형태로 받음
        if isinstance(search_result, dict):
            relevant_games = search_result.get("games", [])
            user_games = search_result.get("user_games")
            empty_library = search_result.get("empty_library", False)
        else:
            relevant_games = search_result
            user_games = None
            empty_library = False
        
        # 빈 라이브러리 처리
        if empty_library:
            answer = (
                "현재 라이브러리에 게임이 없습니다. "
                "Steam 계정을 연동하거나 관심 있는 장르를 말씀해주시면 "
                "맞춤 게임을 추천해드릴게요."
            )
            self.memory_manager.add_ai_message(user_session_id, answer)
            
            if stream:
                yield {
                    "type": "token",
                    "data": {"token": answer}
                }
                yield {
                    "type": "done",
                    "data": {
                        "games": source_games
                    }
                }
            else:
                yield {
                    "answer": answer,
                    "source_games": [],
                    "empty_library": True
                }
            return
        
        # 검색 결과 없음
        if not relevant_games:
            game_recommendations_no_results.labels(intent_type=intent.value).inc()
            answer = "관련 게임을 찾을 수 없습니다. 다른 키워드로 검색해보세요."
            self.memory_manager.add_ai_message(user_session_id, answer)
            
            if stream:
                yield {
                    "type": "token",
                    "data": {"token": answer}
                }
                yield {
                    "type": "done",
                    "data": {
                        "games": source_games
                    }
                }
            else:
                yield {
                    "answer": answer,
                    "source_games": [],
                    "intent": intent.value
                }
            return
        
        game_recommendations_total.labels(intent_type=intent.value).inc()
        
        # 게임 정보 준비
        source_games = [
            {
                "name": game.get("name", "Unknown"),
                "url": f"https://goodgamefinder.xyz/game/{game.get('game_id', 0)}"
            }
            for game in relevant_games
        ]
        
        # 스트리밍일 때 먼저 게임 정보 전송
        if stream:
            yield {
                "type": "games",
                "data": {"games": source_games}
            }
        
        # 프롬프트 생성
        game_context = self.game_formatter.format(relevant_games)
        
        user_context = ""
        if intent == IntentType.USER_CENTRIC and user_games:
            user_context = self.user_formatter.format(user_games)
            logger.info(f"[RAG] User context reused from strategy (length: {len(user_context)} chars)")
        
        system_prompt = PromptTemplates.get(intent)
        full_prompt = self._build_prompt(system_prompt, game_context, user_context, query, chat_history)
        
        # LLM 응답 생성
        if stream:
            # 스트리밍 모드
            full_answer = ""
            async for chunk in self.llm_client.generate_stream(full_prompt):
                full_answer += chunk
                yield {
                    "type": "token",
                    "data": {"token": chunk}
                }
            
            # AI 응답 저장
            self.memory_manager.add_ai_message(user_session_id, full_answer)
            
            # 완료 신호
            yield {
                "type": "done",
                "data": {
                    "games": source_games
                }
            }
        else:
            # 일반 모드 (하위 호환성)
            answer = await self.llm_client.generate(full_prompt)
            self.memory_manager.add_ai_message(user_session_id, answer)
            
            yield {
                "answer": answer,
                "source_games": source_games
            }
        
        elapsed = time.time() - start_time
        logger.info(f"[RAG] Recommend COMPLETED in {elapsed:.3f}s")
    
    def _parse_user_id(self, user_id: Optional[str]) -> Optional[int]:
        """사용자 ID 파싱"""
        try:
            return int(user_id) if user_id else None
        except (ValueError, TypeError):
            return None
    
    async def _get_user_context(self, intent: IntentType, user_id: Optional[int]) -> str:
        """사용자 컨텍스트 로드"""
        if intent != IntentType.USER_CENTRIC or not user_id:
            logger.info(f"[RAG] Skip user context - intent: {intent.value}, user_id: {user_id}")
            return ""
        
        try:
            logger.info(f"[RAG] Loading user context for user_id: {user_id}")
            user_games = await user_games_service.get_user_all_games(user_id)
            
            # 디버깅: 조회된 데이터 확인
            owned_count = len(user_games.get("owned_games", []))
            wishlist_count = len(user_games.get("wishlist", []))
            preferences = user_games.get("preferences", {})
            logger.info(
                f"[RAG] User data loaded - "
                f"owned: {owned_count}, wishlist: {wishlist_count}, "
                f"genres: {preferences.get('top_genres', [])}, "
                f"tags: {preferences.get('top_tags', [])}"
            )
            
            user_context = self.user_formatter.format(user_games)
            logger.info(f"[RAG] User context length: {len(user_context)} chars")
            
            # 디버깅: 실제 컨텍스트 내용 일부 출력
            if user_context:
                logger.debug(f"[RAG] User context preview:\n{user_context[:500]}")
            else:
                logger.warning("[RAG] User context is EMPTY!")
            
            return user_context
        except Exception as e:
            logger.error(f"[RAG] Failed to load user context: {e}", exc_info=True)
            return ""
    
    def _build_prompt(
        self,
        system_prompt: str,
        game_context: str,
        user_context: str,
        query: str,
        chat_history: str = ""
    ) -> str:
        """전체 프롬프트 구성 (대화 기록 포함)"""
        # 대화 기록 섹션 (있을 때만 추가)
        history_section = f"\n{chat_history}\n" if chat_history else ""
        
        # 사용자 정보 섹션 (있을 때만 추가)
        user_info_section = f"\n사용자 정보:\n{user_context}\n" if user_context else ""
        
        full_prompt = f"""{system_prompt}
{history_section}{user_info_section}
참고할 게임 정보:
{game_context}

사용자 질문: {query}

답변:"""
        
        # 디버깅: 프롬프트 구조 확인
        logger.info(
            f"[RAG] Prompt built - "
            f"system: {len(system_prompt)} chars, "
            f"history: {len(chat_history)} chars, "
            f"user_context: {len(user_context)} chars, "
            f"game_context: {len(game_context)} chars, "
            f"total: {len(full_prompt)} chars"
        )
        
        return full_prompt
    
    def _no_results_response(self, intent: IntentType, user_session_id: str = "anonymous") -> Dict[str, Any]:
        """검색 결과 없음 응답 (메모리에 저장)"""
        answer = "관련 게임을 찾을 수 없습니다. 다른 키워드로 검색해보세요."
        
        # AI 응답 저장
        self.memory_manager.add_ai_message(user_session_id, answer)
        
        return {
            "answer": answer,
            "source_games": [],
            "intent": intent.value
        }


_rag_instance = None


def get_rag_chain() -> GameRecommendationRAG:
    """RAG 인스턴스 반환"""
    global _rag_instance
    if _rag_instance is None:
        _rag_instance = GameRecommendationRAG()
        logger.info("RAG chain initialized")
    return _rag_instance
