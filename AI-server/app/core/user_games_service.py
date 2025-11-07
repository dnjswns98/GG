from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.postgres import postgres_db, OwnedGame, LikeGame, User
from app.core.database import mongodb
from loguru import logger
from collections import Counter


class UserGamesService:
    """사용자의 게임 라이브러리 및 위시리스트 조회"""

    @staticmethod
    async def _resolve_user_id(user_identifier: Any, session: AsyncSession) -> Optional[int]:
        try:
            numeric_id = int(user_identifier)
        except (TypeError, ValueError):
            logger.error(f"Invalid user identifier: {user_identifier}")
            return None

        int32_min, int32_max = -(2**31), 2**31 - 1

        if int32_min <= numeric_id <= int32_max:
            return numeric_id

        result = await session.execute(select(User).where(User.steam_id == numeric_id))
        user = result.scalar_one_or_none()

        if user:
            return user.user_id

        logger.info(f"Steam ID {numeric_id} not found in users table")
        return None

    @staticmethod
    async def get_user_owned_games(user_id: int, session: AsyncSession) -> List[Dict[str, Any]]:
        """사용자 라이브러리 조회"""
        try:
            user_id = int(user_id)
            # PostgreSQL에서 소유 게임 조회
            stmt = select(OwnedGame).where(
                OwnedGame.user_id == user_id,
                OwnedGame.is_deleted == False
            )
            result = await session.execute(stmt)
            owned_games = result.scalars().all()

            if not owned_games:
                logger.info(f"User {user_id} has no owned games")
                return []

            # game_id 리스트 추출
            game_ids = [og.game_id for og in owned_games]

            # MongoDB에서 게임 상세 정보 조회
            games = await mongodb.collection.find(
                {"game_id": {"$in": game_ids}}
            ).to_list(length=None)

            # playtime 정보 매핑
            game_dict = {og.game_id: og for og in owned_games}

            for game in games:
                game_id = game.get("game_id")
                if game_id in game_dict:
                    game["playtime_forever"] = game_dict[game_id].playtime_forever
                    game["playtime_2weeks"] = game_dict[game_id].playtime_2weeks

            logger.info(f"User {user_id} has {len(games)} owned games")
            return games

        except Exception as e:
            logger.error(f"Failed to get owned games for user {user_id}: {e}")
            return []

    @staticmethod
    async def get_user_wishlist(user_id: int, session: AsyncSession) -> List[Dict[str, Any]]:
        """사용자 위시리스트 조회"""
        try:
            user_id = int(user_id)
            # PostgreSQL에서 위시리스트 조회
            stmt = select(LikeGame).where(LikeGame.user_id == user_id)
            result = await session.execute(stmt)
            like_games = result.scalars().all()

            if not like_games:
                logger.info(f"User {user_id} has no wishlist games")
                return []

            # game_id 리스트 추출
            game_ids = [lg.game_id for lg in like_games]

            # MongoDB에서 게임 상세 정보 조회
            games = await mongodb.collection.find(
                {"game_id": {"$in": game_ids}}
            ).to_list(length=None)

            logger.info(f"User {user_id} has {len(games)} wishlist games")
            return games

        except Exception as e:
            logger.error(f"Failed to get wishlist for user {user_id}: {e}")
            return []

    @staticmethod
    async def analyze_user_preferences(user_id: int, session: AsyncSession) -> Dict[str, List[str]]:
        """
        사용자의 선호 장르 및 태그 분석
        소유 게임과 위시리스트에서 가장 많이 나타나는 장르와 태그 상위 2개 추출
        """
        try:
            user_id = int(user_id)
            # 소유 게임과 위시리스트 조회
            owned = await UserGamesService.get_user_owned_games(user_id, session)
            wishlist = await UserGamesService.get_user_wishlist(user_id, session)

            all_games = owned + wishlist

            if not all_games:
                logger.info(f"User {user_id} has no games to analyze")
                return {"top_genres": [], "top_tags": []}

            # 장르 및 태그 수집
            genre_counter = Counter()
            tag_counter = Counter()

            for game in all_games:
                metadata = game.get("metadata", {})

                # 장르 수집
                genres = metadata.get("genres", [])
                if genres:
                    genre_counter.update(genres)

                # 태그 수집 (딕셔너리 형태에서 키만 추출)
                tags = metadata.get("tags", {})
                if isinstance(tags, dict):
                    tag_counter.update(tags.keys())
                elif isinstance(tags, list):
                    tag_counter.update(tags)

            # 상위 2개 추출
            top_genres = [genre for genre, _ in genre_counter.most_common(2)]
            top_tags = [tag for tag, _ in tag_counter.most_common(2)]

            logger.info(f"User {user_id} preferences - Genres: {top_genres}, Tags: {top_tags}")

            return {
                "top_genres": top_genres,
                "top_tags": top_tags
            }

        except Exception as e:
            logger.error(f"Failed to analyze user preferences for user {user_id}: {e}")
            return {"top_genres": [], "top_tags": []}

    @staticmethod
    async def get_user_all_games(user_id: int) -> Dict[str, Any]:
        """사용자의 모든 게임 정보 조회 (라이브러리 + 위시리스트 + 선호도)"""
        try:
            user_id = int(user_id)
            async with postgres_db.async_session_maker() as session:
                resolved_user_id = await UserGamesService._resolve_user_id(user_id, session)

                if resolved_user_id is None:
                    logger.info(f"User {user_id} could not be resolved")
                    return {
                        "owned_games": [],
                        "wishlist": [],
                        "preferences": {"top_genres": [], "top_tags": []}
                    }

                owned = await UserGamesService.get_user_owned_games(resolved_user_id, session)
                wishlist = await UserGamesService.get_user_wishlist(resolved_user_id, session)
                preferences = await UserGamesService.analyze_user_preferences(resolved_user_id, session)

                return {
                    "owned_games": owned,
                    "wishlist": wishlist,
                    "preferences": preferences
                }
        except Exception as e:
            logger.error(f"Failed to get user games: {e}")
            return {
                "owned_games": [], 
                "wishlist": [],
                "preferences": {"top_genres": [], "top_tags": []}
            }


# 싱글톤 인스턴스
user_games_service = UserGamesService()