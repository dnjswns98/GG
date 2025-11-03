from typing import List
from sqlalchemy import text
from app.core.config import settings
from app.models.game_dto import GameDto
from app.db.session import engine


def fetch_game_details(game_ids: List[int]) -> List[GameDto]:
    if not game_ids:
        return []

    sql = text("""
        SELECT 
            g.game_id,
            g.game_name,
            g.game_initial_price,
            g.game_discount,
            g.game_final_price,
            COALESCE(AVG(r.rating), 0) AS avg_rating,
            g.header_image,
            -- ✅ 장르만 모으기: attributes.type = 'genre'
            ARRAY_AGG(DISTINCT a.name ORDER BY a.name) FILTER (WHERE a.name IS NOT NULL) AS genres
        FROM games g
        LEFT JOIN game_attributes ga ON ga.game_id = g.game_id
        LEFT JOIN attributes a 
               ON a.attribute_id = ga.attribute_id 
              AND lower(a.type) = 'genre'                    -- ← 여기!
        LEFT JOIN reviews r ON r.game_id = g.game_id
        WHERE g.game_id = ANY(:ids)
        GROUP BY g.game_id
    """)

    with engine.connect() as conn:
        rows = conn.execute(sql, {"ids": game_ids}).fetchall()

    return [
        GameDto(
            gameId=row.game_id,
            gameName=row.game_name,
            gameInitialPrice=row.game_initial_price,
            gameDiscount=row.game_discount,
            gameFinalPrice=row.game_final_price,
            rating=float(row.avg_rating) if row.avg_rating is not None else None,
            headerImage=row.header_image,
            genres=row.genres or []
        )
        for row in rows
    ]