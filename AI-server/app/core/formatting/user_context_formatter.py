from typing import Dict, Any


class UserContextFormatter:
    """사용자 정보 포매터"""
    
    @staticmethod
    def format(user_games: Dict[str, Any]) -> str:
        """사용자 게임 정보를 컨텍스트로 포맷팅"""
        owned = user_games.get("owned_games", [])
        wishlist = user_games.get("wishlist", [])
        preferences = user_games.get("preferences", {})
        
        top_genres = preferences.get("top_genres", [])
        top_tags = preferences.get("top_tags", [])
        
        context_parts = []
        
        if top_genres or top_tags:
            context_parts.append("=== 사용자 선호 정보 ===")
            if top_genres:
                context_parts.append(f"선호 장르: {', '.join(top_genres)}")
            if top_tags:
                context_parts.append(f"선호 태그: {', '.join(top_tags)}")
            context_parts.append("")
        
        if owned:
            context_parts.append("=== 사용자가 소유한 게임 ===")
            for game in owned[:10]:
                playtime = game.get("playtime_forever", 0) // 60
                genres = ", ".join(game.get("metadata", {}).get("genres", []))
                context_parts.append(
                    f"- {game.get('name')} (플레이 시간: {playtime}시간, 장르: {genres})"
                )
        
        if wishlist:
            context_parts.append("\n=== 사용자의 위시리스트 ===")
            for game in wishlist[:10]:
                genres = ", ".join(game.get("metadata", {}).get("genres", []))
                context_parts.append(f"- {game.get('name')} (장르: {genres})")
        
        return "\n".join(context_parts) if context_parts else ""
