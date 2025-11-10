from typing import List, Dict, Any, Optional
from pymongo.collection import Collection
from app.core.config import settings
from app.core.query_processing.genre_extractor import GenreExtractor
from app.core.query_processing.query_cleaner import QueryCleaner
from loguru import logger
import time


class BM25SearchService:
    """BM25 검색 서비스"""
    
    def __init__(self, collection: Collection):
        self.collection = collection
    
    def search_with_preferences(
        self,
        query: str,
        user_preferences: Optional[Dict[str, List[str]]] = None,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        """사용자 선호도를 반영한 BM25 검색"""
        start_time = time.time()
        logger.debug("[BM25 Search] START")
        
        try:
            genre_keywords = GenreExtractor.extract(query)
            
            if user_preferences:
                top_genres = user_preferences.get("top_genres", [])
                genre_keywords.extend([g for g in top_genres if g not in genre_keywords])
                logger.info(f"User preferences added - Genres: {top_genres}")
            
            cleaned_query = QueryCleaner.clean(query, genre_keywords)
            
            logger.info(f"Original query: {query}")
            logger.info(f"Final genre keywords: {genre_keywords}")
            logger.info(f"Cleaned query: {cleaned_query}")
            
            pipeline = self._build_search_pipeline(
                query, cleaned_query, genre_keywords, user_preferences, limit
            )
            
            results = list(self.collection.aggregate(pipeline))
            elapsed = time.time() - start_time
            logger.info(f"[BM25 Search] COMPLETED in {elapsed:.3f}s ({len(results)} results)")
            
            return results
        
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"[BM25 Search] FAILED after {elapsed:.3f}s: {e}")
            return []
    
    def _build_search_pipeline(
        self,
        original_query: str,
        cleaned_query: str,
        genre_keywords: List[str],
        user_preferences: Optional[Dict[str, List[str]]],
        limit: int
    ) -> List[Dict[str, Any]]:
        """검색 파이프라인 구성"""
        should_clauses = []
        
        if genre_keywords:
            should_clauses.append({
                "text": {
                    "query": " ".join(genre_keywords),
                    "path": "metadata.genres",
                    "score": {"boost": {"value": 10.0}}
                }
            })
        
        if user_preferences and user_preferences.get("top_tags"):
            should_clauses.append({
                "text": {
                    "query": " ".join(user_preferences["top_tags"]),
                    "path": "text_content",
                    "score": {"boost": {"value": 5.0}}
                }
            })
        
        if cleaned_query:
            should_clauses.append({
                "text": {
                    "query": cleaned_query,
                    "path": "text_content",
                    "score": {"boost": {"value": 2.0}}
                }
            })
        
        should_clauses.append({
            "text": {
                "query": original_query,
                "path": "name",
                "score": {"boost": {"value": 1.0}}
            }
        })
        
        return [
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
