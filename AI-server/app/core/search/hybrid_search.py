from typing import List, Dict, Any, Optional
from pymongo.collection import Collection
from app.core.config import settings
from app.core.search.vector_search import VectorSearchService
from app.core.search.bm25_search import BM25SearchService
from loguru import logger
import time


class HybridSearchService:
    """Hybrid Search (RRF)"""
    
    def __init__(
        self,
        vector_service: VectorSearchService,
        bm25_service: BM25SearchService,
        collection: Collection
    ):
        self.vector_service = vector_service
        self.bm25_service = bm25_service
        self.collection = collection
    
    def search(
        self,
        query: str,
        user_preferences: Optional[Dict[str, List[str]]] = None,
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        """Hybrid Search 실행"""
        start_time = time.time()
        logger.debug("[Hybrid Search] START")
        
        k = settings.rrf_k
        
        bm25_results = self.bm25_service.search_with_preferences(
            query, user_preferences, limit=limit * 4
        )
        
        vector_docs = self.vector_service.search(query, limit=limit * 4)
        
        rrf_scores = {}
        
        for rank, result in enumerate(bm25_results, 1):
            game_id = result.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)
        
        for rank, doc in enumerate(vector_docs, 1):
            game_id = doc.metadata.get("game_id")
            if game_id:
                rrf_scores[game_id] = rrf_scores.get(game_id, 0) + 1 / (k + rank)
        
        sorted_game_ids = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)[:limit]
        game_ids = [g[0] for g in sorted_game_ids]
        results = list(self.collection.find({"game_id": {"$in": game_ids}}))
        
        results_sorted = []
        for game_id in game_ids:
            for result in results:
                if result.get("game_id") == game_id:
                    result["search_score"] = rrf_scores[game_id]
                    results_sorted.append(result)
                    break
        
        elapsed = time.time() - start_time
        logger.info(f"[Hybrid Search] COMPLETED in {elapsed:.3f}s")
        
        return results_sorted
