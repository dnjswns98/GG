"""
의도 분류 모듈
사용자 쿼리의 의도를 5가지 카테고리로 분류합니다.
"""

from typing import Optional
from enum import Enum
from loguru import logger
import re


class IntentType(str, Enum):
    """의도 타입 정의"""
    USER_CENTRIC = "user_centric"      # 개인화 추천
    QUERY_CENTRIC = "query_centric"    # 일반 질문
    GAME_SPECIFIC = "game_specific"    # 특정 게임 정보
    DISCOVERY = "discovery"            # 트렌드 탐색
    INVALID = "invalid"                # 무효 입력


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

    # 무효 입력 패턴
    INVALID_PATTERNS = [
        r'^(.)\1{4,}$',        # 같은 문자 5회 이상 반복 (ㅋㅋㅋㅋㅋ, 아아아아아)
        r'^[!?.,\s]+$',        # 특수문자/공백만
        r'^[ㄱ-ㅎㅏ-ㅣ]+$',    # 자음/모음만
    ]
    
    MIN_QUERY_LENGTH = 2
    MAX_REPEAT_RATIO = 0.7  # 같은 문자가 70% 이상이면 무효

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

        # 0. 입력 유효성 검증 (최우선)
        if not cls._is_valid_query(query_lower):
            logger.warning(f"Intent: INVALID - {query[:50]}")
            return IntentType.INVALID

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

    @classmethod
    def _is_valid_query(cls, query: str) -> bool:
        """
        쿼리 유효성 검증

        Args:
            query: 검증할 쿼리 (소문자, 공백 제거됨)

        Returns:
            bool: 유효한 쿼리 여부
        """
        # 1. 최소 길이 체크
        if len(query) < cls.MIN_QUERY_LENGTH:
            logger.debug(f"Invalid: too short (len={len(query)})")
            return False

        # 2. 정규식 패턴 체크
        for pattern in cls.INVALID_PATTERNS:
            if re.match(pattern, query):
                logger.debug(f"Invalid: matched pattern {pattern}")
                return False

        # 3. 반복 문자 비율 체크
        if len(query) > 0:
            most_common_char = max(set(query), key=query.count)
            repeat_ratio = query.count(most_common_char) / len(query)
            if repeat_ratio > cls.MAX_REPEAT_RATIO:
                logger.debug(f"Invalid: repeat ratio {repeat_ratio:.2f} > {cls.MAX_REPEAT_RATIO}")
                return False

        # 4. 의미 있는 단어 포함 여부 (한글/영문/숫자 2글자 이상)
        if not re.search(r'[가-힣a-zA-Z0-9]{2,}', query):
            logger.debug("Invalid: no meaningful words")
            return False

        return True