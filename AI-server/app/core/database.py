from pymongo import MongoClient
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
from loguru import logger


class MongoDB:
    client: AsyncIOMotorClient = None
    db = None
    collection = None


mongodb = MongoDB()


async def connect_to_mongodb():
    """MongoDB 비동기 연결"""
    try:
        mongodb.client = AsyncIOMotorClient(settings.mongodb_uri)
        mongodb.db = mongodb.client[settings.mongodb_db_name]
        mongodb.collection = mongodb.db[settings.mongodb_collection_name]

        # 연결 테스트
        await mongodb.client.admin.command('ping')
        logger.info(f"✓ Connected to MongoDB: {settings.mongodb_db_name}.{settings.mongodb_collection_name}")
    except Exception as e:
        logger.error(f"✗ Failed to connect to MongoDB: {e}")
        raise


async def close_mongodb_connection():
    """MongoDB 연결 종료"""
    if mongodb.client:
        mongodb.client.close()
        logger.info("MongoDB connection closed")


def get_sync_collection():
    """동기 방식 MongoDB 연결 (LangChain용)"""
    client = MongoClient(settings.mongodb_uri)
    db = client[settings.mongodb_db_name]
    return db[settings.mongodb_collection_name]