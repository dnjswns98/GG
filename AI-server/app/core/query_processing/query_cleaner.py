from typing import List


class QueryCleaner:
    """쿼리 정제기"""
    
    STOPWORDS = [
        "추천해줘", "추천해", "추천", "알려줘", "알려",
        "찾아줘", "찾아", "보여줘", "보여",
        "최고의", "좋은", "재미있는", "인기있는",
        "게임", "game"
    ]
    
    @classmethod
    def clean(cls, query: str, genre_keywords: List[str]) -> str:
        """불필요한 단어 제거"""
        cleaned = query.lower()
        
        for word in cls.STOPWORDS:
            cleaned = cleaned.replace(word, " ")
        
        for genre in genre_keywords:
            cleaned = cleaned.replace(genre.lower(), " ")
        
        cleaned = " ".join(cleaned.split()).strip()
        return cleaned if cleaned else query
