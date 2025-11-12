package com.gg.application.game.repository;

import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GameRepository extends JpaRepository<Game, Long>, GameRepositoryCustom {

    @Query("select g.headerImage " +
            "from Game g " +
            "where g.id = :gameId")
    Optional<String> findHeaderImageById(@Param("gameId") Long gameId);

    @Query("""
        select cast(round(coalesce(avg(r.rating), 0), 1) as float)
        from Review r
        where r.game.id = :gameId
    """)
    Float findAvgRatingByGameId(@Param("gameId") Long gameId);

    @Query("""
        select r.game.id as gameId, cast(round(coalesce(avg(r.rating), 0), 1) as float) as rating
        from Review r
        where r.game.id in :gameIds
        group by r.game.id
    """)
    List<Object[]> findAvgRatingsByGameIds(@Param("gameIds") List<Long> gameIds);

    @Query("select new com.gg.application.game.dto.response.GameIdNamePair(ga.id.gameId, a.name) " +
            "from GameAttribute ga " +
            "join Attribute a on a.id = ga.id.attributeId " +
            "where ga.id.gameId in :gameIds " +
            "and a.type = :type")
    List<GameIdNamePair> findAttributeNamebyGameIdAndType(@Param("gameIds") List<Long> gameIds, @Param("type") AttributeType type);

    /**
     * 게임의 좋아요 수를 1 증가시킵니다 (원자적 연산)
     *
     * @param gameId 게임 ID
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
        UPDATE games 
        SET like_count = like_count + 1, updated_at = NOW()
        WHERE game_id = :gameId
        """, nativeQuery = true)
    void incrementLikeCount(@Param("gameId") Long gameId);

    /**
     * 게임의 좋아요 수를 1 감소시킵니다 (원자적 연산)
     *
     * @param gameId 게임 ID
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
        UPDATE games 
        SET like_count = GREATEST(like_count - 1, 0), updated_at = NOW()
        WHERE game_id = :gameId
        """, nativeQuery = true)
    void decrementLikeCount(@Param("gameId") Long gameId);
}
