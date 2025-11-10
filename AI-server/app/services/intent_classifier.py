"""
의도 분류 모듈
사용자 쿼리의 의도를 4가지 카테고리로 분류합니다.
"""

from typing import Optional
from enum import Enum
from loguru import logger


class IntentType(str, Enum):
    """의도 타입 정의"""
    USER_CENTRIC = "user_centric"      # 개인화 추천
    QUERY_CENTRIC = "query_centric"    # 일반 질문
    GAME_SPECIFIC = "game_specific"    # 특정 게임 정보
    DISCOVERY = "discovery"            # 트렌드 탐색


class IntentClassifier:
    """규칙 기반 의도 분류기"""

    # 패턴 정의
    PATTERNS = {
        IntentType.USER_CENTRIC: [
            "내가", "나한테", "내 취향", "내 라이브러리", "내 게임",
            "비슷한", "내가 플레이", "내가 좋아", "나랑 맞",
            "내 스타일", "나처럼", "내가 즐긴"
        ],
        IntentType.GAME_SPECIFIC: [
            "어때", "평가", "재미있어", "괜찮아", "어떻게",
            "vs", "비교", "차이", "리뷰"
        ],
        IntentType.DISCOVERY: [
            "요즘", "인기", "최신", "트렌드", "명작",
            "베스트", "top", "순위", "추세", "히트",
            "화제", "유명", "핫한"
        ]
    }

    @classmethod
    def classify(cls, query: str, user_id: Optional[str] = None) -> IntentType:
        """
        쿼리 의도 분류

        Args:
            query: 사용자 쿼리
            user_id: 사용자 ID (선택)

        Returns:
            IntentType: 분류된 의도
        """
        query_lower = query.lower().strip()

        # 1. 특정 게임 정보 질문 (우선순위 높음)
        if cls._is_game_specific(query_lower):
            logger.info(f"Intent: GAME_SPECIFIC - {query[:50]}")
            return IntentType.GAME_SPECIFIC

        # 2. 개인화 추천 (user_id 필요)
        if user_id and cls._is_user_centric(query_lower):
            logger.info(f"Intent: USER_CENTRIC - {query[:50]}")
            return IntentType.USER_CENTRIC

        # 3. 트렌드 탐색
        if cls._is_discovery(query_lower):
            logger.info(f"Intent: DISCOVERY - {query[:50]}")
            return IntentType.DISCOVERY

        # 4. 기본값: 일반 질문
        logger.info(f"Intent: QUERY_CENTRIC - {query[:50]}")
        return IntentType.QUERY_CENTRIC

    @classmethod
    def _is_game_specific(cls, query: str) -> bool:
        """특정 게임 정보 질문 판단"""
        # 짧은 질문 + 특정 키워드
        if len(query.split()) <= 6:
            return any(
                keyword in query 
                for keyword in cls.PATTERNS[IntentType.GAME_SPECIFIC]
            )
        return False

    @classmethod
    def _is_user_centric(cls, query: str) -> bool:
        """개인화 추천 판단"""
        return any(
            keyword in query 
            for keyword in cls.PATTERNS[IntentType.USER_CENTRIC]
        )

    @classmethod
    def _is_discovery(cls, query: str) -> bool:
        """트렌드 탐색 판단"""
        return any(
            keyword in query 
            for keyword in cls.PATTERNS[IntentType.DISCOVERY]
        )