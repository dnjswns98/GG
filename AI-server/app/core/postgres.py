from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy import Column, Integer, BigInteger, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.config import settings
from loguru import logger
from typing import Optional, List, Dict, Any

Base = declarative_base()


# SQLAlchemy 모델 정의
class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True)
    steam_id = Column(BigInteger, nullable=False)
    user_name = Column(String(20), nullable=False)
    is_deleted = Column(Boolean, default=False)

    # 관계 정의
    owned_games = relationship("OwnedGame", back_populates="user")
    like_games = relationship("LikeGame", back_populates="user")


class OwnedGame(Base):
    __tablename__ = "owned_games"

    user_id = Column(Integer, ForeignKey("users.user_id"), primary_key=True)
    game_id = Column(Integer, primary_key=True)
    playtime_2weeks = Column(Integer, default=0)
    playtime_forever = Column(Integer, default=0)
    is_deleted = Column(Boolean, default=False)

    # 관계 정의
    user = relationship("User", back_populates="owned_games")


class LikeGame(Base):
    __tablename__ = "like_games"

    user_id = Column(Integer, ForeignKey("users.user_id"), primary_key=True)
    game_id = Column(Integer, primary_key=True)

    # 관계 정의
    user = relationship("User", back_populates="like_games")


# PostgreSQL 연결 관리
class PostgresDB:
    def __init__(self):
        self.engine = None
        self.async_session_maker = None

    async def connect(self):
        """PostgreSQL 연결"""
        try:
            # asyncpg 엔진 생성
            self.engine = create_async_engine(
                settings.postgres_uri,
                echo=False,  # SQL 로깅 (개발 시 True)
                pool_size=10,
                max_overflow=20
            )

            self.async_session_maker = async_sessionmaker(
                self.engine,
                class_=AsyncSession,
                expire_on_commit=False
            )

            # 연결 테스트
            async with self.engine.begin() as conn:
                await conn.run_sync(lambda _: None)

            logger.info("✓ Connected to PostgreSQL")
        except Exception as e:
            logger.error(f"✗ Failed to connect to PostgreSQL: {e}")
            raise

    async def close(self):
        """PostgreSQL 연결 종료"""
        if self.engine:
            await self.engine.dispose()
            logger.info("PostgreSQL connection closed")

    async def get_session(self) -> AsyncSession:
        """세션 생성"""
        async with self.async_session_maker() as session:
            yield session


# 싱글톤 인스턴스
postgres_db = PostgresDB()