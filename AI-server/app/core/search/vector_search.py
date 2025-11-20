from typing import List
from langchain_core.documents import Document
from langchain_mongodb import MongoDBAtlasVectorSearch
from loguru import logger
import time


class VectorSearchService:
    """Vector 검색 서비스"""
    
    def __init__(self, vector_store: MongoDBAtlasVectorSearch):
        self.vector_store = vector_store
    
    def search(self, query: str, limit: int = 10) -> List[Document]:
        """Vector 검색 실행"""
        start_time = time.time()
        logger.debug(f"[Vector Search] START - query: {query[:50]}")
        
        try:
            docs = self.vector_store.similarity_search(query, k=limit)
            elapsed = time.time() - start_time
            logger.info(f"[Vector Search] COMPLETED in {elapsed:.3f}s ({len(docs)} results)")
            return docs
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"[Vector Search] FAILED after {elapsed:.3f}s: {e}")
            return []
