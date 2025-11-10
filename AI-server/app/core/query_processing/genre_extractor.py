from typing import List


class GenreExtractor:
    """장르 키워드 추출기"""
    
    GENRE_MAP = {
        # FPS 관련
        "fps": ["FPS", "First-Person Shooter", "Shooter"],
        "슈팅": ["FPS", "Shooter", "Shoot 'Em Up"],
        "총": ["FPS", "Shooter"],

        # RPG 관련
        "rpg": ["RPG", "Role-Playing"],
        "롤플레잉": ["RPG", "Role-Playing"],

        # 액션 관련
        "액션": ["Action"],
        "action": ["Action"],

        # 전략 관련
        "전략": ["Strategy"],
        "strategy": ["Strategy"],
        "rts": ["Strategy", "RTS"],

        # 시뮬레이션 관련
        "시뮬레이션": ["Simulation"],
        "simulation": ["Simulation"],
        "sim": ["Simulation"],

        # 어드벤처 관련
        "어드벤처": ["Adventure"],
        "adventure": ["Adventure"],
        "탐험": ["Adventure"],

        # 퍼즐 관련
        "퍼즐": ["Puzzle"],
        "puzzle": ["Puzzle"],

        # 레이싱 관련
        "레이싱": ["Racing"],
        "racing": ["Racing"],
        "드라이빙": ["Racing", "Driving"],

        # 스포츠 관련
        "스포츠": ["Sports"],
        "sports": ["Sports"],

        # 인디 관련
        "인디": ["Indie"],
        "indie": ["Indie"],

        # 공포 관련
        "공포": ["Horror"],
        "호러": ["Horror"],
        "horror": ["Horror"],

        # 멀티플레이어 관련
        "멀티": ["Multiplayer", "Co-op"],
        "협동": ["Co-op", "Multiplayer"],
        "coop": ["Co-op"],
        "multiplayer": ["Multiplayer"],
    }
    
    @classmethod
    def extract(cls, query: str) -> List[str]:
        """쿼리에서 장르 키워드 추출"""
        query_lower = query.lower()
        extracted = []
        
        for keyword, genres in cls.GENRE_MAP.items():
            if keyword in query_lower:
                extracted.extend(genres)
        
        return list(set(extracted))
