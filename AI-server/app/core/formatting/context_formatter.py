from typing import List, Dict, Any
from loguru import logger
import time


class GameContextFormatter:
    """게임 정보 포매터"""
    
    @staticmethod
    def format(games: List[Dict[str, Any]]) -> str:
        """게임 목록을 컨텍스트 텍스트로 변환"""
        start_time = time.time()
        logger.debug(f"[Context Formatting] START ({len(games)} games)")
        
        context_parts = []
        
        for idx, game in enumerate(games, 1):
            game_info = f"""
[게임 {idx}]
- 이름: {game.get('name', 'Unknown')}
- 장르: {', '.join(game.get('metadata', {}).get('genres', []))}
- 카테고리: {', '.join(game.get('metadata', {}).get('categories', []))}
- 태그: {', '.join(game.get('metadata', {}).get('tags', {}).keys())}
- 설명: {game.get('descriptions', {}).get('short', 'N/A')[:200]}
- 평점: 긍정 {game.get('ratings', {}).get('positive', 0)}, 부정 {game.get('ratings', {}).get('negative', 0)}
- 메타크리틱: {game.get('ratings', {}).get('metacritic_score', 'N/A')}
            """.strip()
            context_parts.append(game_info)
        
        elapsed = time.time() - start_time
        logger.info(f"[Context Formatting] COMPLETED in {elapsed:.3f}s")
        
        return "\n\n".join(context_parts)
