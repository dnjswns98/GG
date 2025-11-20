"""
검색 전략 모듈
의도별로 최적화된 검색 전략을 제공합니다.
"""

from typing import Dict, Any, List, Optional
from abc import ABC, abstractmethod
from app.services.intent_classifier import IntentType
from app.core.metrics import track_rag_search
from app.core.database import mongodb
from app.core.config import settings
import httpx
import asyncio
from loguru import logger
import time


class SearchStrategy(ABC):
    """검색 전략 인터페이스"""

    @abstractmethod
    async def search(
        self,
        query: str,
        user_id: Optional[int],
        rag_chain: Any
    ) -> List[Dict[str, Any]]:
        """검색 수행"""
        pass


class UserCentricStrategy(SearchStrategy):
    """개인화 추천 전략"""

    @track_rag_search("user_centric")
    async def search(self, query: str, user_id: Optional[int], rag_chain: Any):
        """사용자 라이브러리 기반 검색"""
        logger.info(f"[UserCentric] 사용자 {user_id} 라이브러리 기반 검색")

        if not user_id:
            logger.warning("[UserCentric] user_id 없음 - QueryCentric로 폴백")
            result = await QueryCentricStrategy().search(query, user_id, rag_chain)
            return {"games": result, "user_games": None, "fallback": True}

        # 1. 사용자 게임 정보 조회 (1회만)
        try:
            from app.core.user_games_service import user_games_service
            user_games = await user_games_service.get_user_all_games(user_id)
        except Exception as e:
            logger.error(f"[UserCentric] 사용자 게임 조회 실패: {e}")
            result = await QueryCentricStrategy().search(query, user_id, rag_chain)
            return {"games": result, "user_games": None, "fallback": True}

        # 2. 빈 라이브러리 체크
        if not user_games.get("owned_games") and not user_games.get("wishlist"):
            logger.warning(f"[UserCentric] 사용자 {user_id} 라이브러리 비어있음")
            return {
                "games": [],
                "user_games": user_games,
                "empty_library": True
            }

        # 3. 소유 게임 ID 추출 (제외 필터)
        owned_game_ids = [
            str(game.get("game_id")) 
            for game in user_games.get("owned_games", [])
        ]

        # 4. 선호도 중심 검색 (가중치 높게)
        results = await asyncio.to_thread(
            rag_chain.hybrid_search_with_user,
            query,
            user_preferences=user_games.get("preferences"),
            limit=10
        )

        # 5. 소유 게임 제외 필터링
        filtered_results = [
            game for game in results 
            if str(game.get("game_id")) not in owned_game_ids
        ]

        logger.info(
            f"[UserCentric] {len(filtered_results)}개 게임 추천 "
            f"(전체 {len(results)}개 중 소유 게임 {len(results) - len(filtered_results)}개 제외)"
        )

        # user_games도 함께 반환하여 재사용 가능하도록
        return {
            "games": filtered_results[:5],
            "user_games": user_games,
            "empty_library": False
        }


class QueryCentricStrategy(SearchStrategy):
    """일반 질문 전략"""

    @track_rag_search("query_centric")
    async def search(self, query: str, user_id: Optional[int], rag_chain: Any):
        """쿼리 중심 검색"""
        logger.info(f"[QueryCentric] 쿼리 중심 검색")

        # 사용자 선호도는 약하게 반영
        user_preferences = None
        if user_id:
            try:
                from app.core.user_games_service import user_games_service
                user_games = await user_games_service.get_user_all_games(user_id)
                user_preferences = user_games.get("preferences")
                logger.debug(f"[QueryCentric] 사용자 선호도 포함")
            except Exception as e:
                logger.warning(f"[QueryCentric] 사용자 선호도 조회 실패 (계속 진행): {e}")

        # 하이브리드 검색
        results = await asyncio.to_thread(
            rag_chain.hybrid_search_with_user,
            query,
            user_preferences=user_preferences,
            limit=5
        )

        logger.info(f"[QueryCentric] {len(results)}개 게임 검색됨")
        # 하위 호환성을 위해 리스트 반환 유지
        return results


class GameSpecificStrategy(SearchStrategy):
    """특정 게임 정보 전략 (Atlas Search 사용)"""

    @track_rag_search("game_specific")
    async def search(self, query: str, user_id: Optional[int], rag_chain: Any):
        """게임명 직접 검색 (Atlas Search with Fuzzy)"""
        logger.info(f"[GameSpecific] 게임명 직접 검색 (Atlas Search)")

        # 게임명 추출 (간단한 방법)
        # "발할라 어때?" -> "발할라"
        game_name = query
        for word in ["어때", "재미있어", "괜찮아", "평가", "리뷰", "?", "!"]:
            game_name = game_name.replace(word, "")
        game_name = game_name.strip()

        logger.debug(f"[GameSpecific] 추출된 게임명: {game_name}")

        try:
            # Atlas Search 파이프라인 구성
            pipeline = [
                {
                    "$search": {
                        "index": settings.text_search_index,
                        "text": {
                            "query": game_name,
                            "path": ["name", "text_content"],
                            "fuzzy": {
                                "maxEdits": 2,
                                "prefixLength": 0,
                                "maxExpansions": 50
                            }
                        }
                    }
                },
                {"$limit": 3},
                {
                    "$addFields": {
                        "search_score": {"$meta": "searchScore"}
                    }
                },
                {
                    "$project": {
                        "game_id": 1,
                        "name": 1,
                        "descriptions": 1,
                        "metadata": 1,
                        "ratings": 1,
                        "price": 1,
                        "media": 1,
                        "search_score": 1
                    }
                }
            ]

            # 파이프라인 실행
            results = await mongodb.collection.aggregate(pipeline).to_list(length=3)

            logger.info(f"[GameSpecific] {len(results)}개 게임 검색됨 (Atlas Search)")
            
            # 검색 결과 디버깅 (상위 결과 로깅)
            if results:
                top_result = results[0]
                logger.debug(
                    f"[GameSpecific] Top result: {top_result.get('name')} "
                    f"(score: {top_result.get('search_score', 0):.2f})"
                )
            
            return results
            
        except Exception as e:
            logger.error(f"[GameSpecific] Atlas Search 실패: {e}")
            # 폴백: 일반 검색
            logger.warning("[GameSpecific] Fallback to QueryCentric")
            return await QueryCentricStrategy().search(query, user_id, rag_chain)


class DiscoveryStrategy(SearchStrategy):
    """트렌드 탐색 전략 (백엔드 인기 게임 API 활용)"""

    # 백엔드 API URL (환경변수로 관리 권장)
    BACKEND_API_URL = "https://goodgamefinder.xyz/py/popular"

    # 선택적 캐싱 (백엔드가 이미 최적화된 경우 불필요)
    _popular_games_cache = None
    _cache_timestamp = 0
    _cache_ttl = 300  # 5분 (백엔드 업데이트 주기에 맞춤)

    async def _fetch_popular_games(
        self, 
        page: int = 0, 
        size: int = 20
    ) -> Dict[str, Any]:
        """백엔드에서 인기 게임 조회"""

        # 캐시 확인 (선택적)
        current_time = time.time()
        if (self._popular_games_cache is not None and 
            current_time - self._cache_timestamp < self._cache_ttl):
            logger.debug("[Discovery] Using cached popular games")
            return self._popular_games_cache

        # 백엔드 API 호출
        logger.info(f"[Discovery] Fetching popular games from backend (page={page}, size={size})")

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(
                    self.BACKEND_API_URL,
                    params={"page": page, "size": size}
                )

                if response.status_code == 200:
                    data = response.json()

                    # 캐시 저장
                    self._popular_games_cache = data
                    self._cache_timestamp = current_time

                    logger.info(
                        f"[Discovery] Fetched {len(data.get('items', []))} popular games "
                        f"(total: {data.get('total', 0)})"
                    )

                    return data
                else:
                    logger.error(f"[Discovery] Backend API error: {response.status_code}")
                    return {"items": []}

        except httpx.TimeoutException:
            logger.error("[Discovery] Backend API timeout")
            return {"items": []}
        except Exception as e:
            logger.error(f"[Discovery] Failed to fetch popular games: {e}")
            return {"items": []}

    def _filter_by_query(
        self, 
        games: List[Dict[str, Any]], 
        query: str
    ) -> List[Dict[str, Any]]:
        """쿼리에 맞게 게임 필터링 (장르, 키워드 기반)"""
        if not query:
            return games

        query_lower = query.lower()
        filtered = []

        # 장르 키워드 추출
        genre_keywords = {
            "fps": ["FPS", "Shooter"],
            "rpg": ["RPG"],
            "액션": ["Action"],
            "전략": ["Strategy"],
            "시뮬레이션": ["Simulation"],
            "어드벤처": ["Adventure"],
            "공포": ["Horror"]
        }

        for game in games:
            # 장르 매칭
            genres = game.get("genres", [])
            genres_text = " ".join(genres).lower() if genres else ""

            # 게임명 매칭
            game_name = game.get("gameName", "").lower()

            # 설명 매칭
            explanation = game.get("explanation", "").lower()

            # 쿼리와 관련성 확인
            match = False

            # 직접 매칭
            if (query_lower in game_name or 
                query_lower in genres_text or 
                query_lower in explanation):
                match = True

            # 장르 키워드 매칭
            for keyword, genre_list in genre_keywords.items():
                if keyword in query_lower:
                    if any(g.lower() in genres_text for g in genre_list):
                        match = True
                        break

            if match:
                filtered.append(game)

        # 필터링 결과가 없으면 전체 반환
        if not filtered:
            logger.debug(f"[Discovery] No genre match, returning all games")
            return games

        logger.debug(f"[Discovery] Filtered {len(filtered)}/{len(games)} games by query")
        return filtered

    def _convert_to_rag_format(self, backend_game: Dict[str, Any]) -> Dict[str, Any]:
        """백엔드 게임 데이터를 RAG 형식으로 변환"""
        return {
            "game_id": str(backend_game.get("gameId")),
            "name": backend_game.get("gameName", "Unknown"),
            "descriptions": {
                "short": backend_game.get("explanation", "")
            },
            "metadata": {
                "genres": backend_game.get("genres", []),
                "categories": [],
                "tags": {}
            },
            "ratings": {
                "positive": backend_game.get("rating", 0),
                "negative": 0,
                "metacritic_score": 0
            },
            "price": {
                "initial": backend_game.get("gameInitialPrice", 0),
                "final": backend_game.get("gameFinalPrice", 0),
                "discount": backend_game.get("gameDiscount", 0)
            },
            "media": {
                "header_image": backend_game.get("headerImage", "")
            }
        }

    @track_rag_search("discovery")
    async def search(self, query: str, user_id: Optional[int], rag_chain: Any):
        """쿼리 기반 인기 게임 검색"""
        logger.info(f"[Discovery] Query-based popular game search: {query[:50]}")

        # 1. 백엔드에서 인기 게임 조회
        popular_data = await self._fetch_popular_games(page=0, size=20)
        popular_games = popular_data.get("items", [])

        if not popular_games:
            logger.warning("[Discovery] No popular games found - fallback to QueryCentric")
            # 폴백: 일반 검색
            return await QueryCentricStrategy().search(query, user_id, rag_chain)

        # 2. 쿼리와 관련된 게임 필터링 (선택적)
        if query:
            filtered_games = self._filter_by_query(popular_games, query)
        else:
            filtered_games = popular_games

        # 3. RAG 형식으로 변환
        rag_format_games = [
            self._convert_to_rag_format(game) 
            for game in filtered_games[:10]
        ]

        # 4. 상위 게임 로깅
        if rag_format_games:
            logger.info(
                f"[Discovery] Top game: {rag_format_games[0].get('name')} "
                f"(rating: {rag_format_games[0].get('ratings', {}).get('positive', 0)})"
            )

        return rag_format_games[:5]


# 전략 팩토리 (싱글톤 패턴)
STRATEGY_MAP = {
    IntentType.USER_CENTRIC: UserCentricStrategy(),
    IntentType.QUERY_CENTRIC: QueryCentricStrategy(),
    IntentType.GAME_SPECIFIC: GameSpecificStrategy(),
    IntentType.DISCOVERY: DiscoveryStrategy(),
}


def get_search_strategy(intent: IntentType) -> SearchStrategy:
    """
    의도에 맞는 검색 전략 반환

    Args:
        intent: 의도 타입

    Returns:
        SearchStrategy: 검색 전략 인스턴스
    """
    return STRATEGY_MAP.get(intent, QueryCentricStrategy())