package com.gg.application.user.repository;

import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.entity.OwnedGame;
import com.gg.application.user.entity.OwnedGameId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface OwnedGameRepository extends JpaRepository<OwnedGame, OwnedGameId> {

    List<OwnedGame> findByIdUserIdAndIdGameIdIn(Integer userId, Collection<Long> gameIds);

    // INSERT: JPQL 미지원 → Native 사용 (PostgreSQL)
    @Modifying
    @Query(value = """
        INSERT INTO owned_games
            (user_id, game_id, playtime_2weeks, playtime_forever, is_deleted, created_at, updated_at)
        VALUES
            (:#{#dto.userId}, :#{#dto.gameId}, COALESCE(:#{#dto.playtime2weeks},0), COALESCE(:#{#dto.playtimeForever},0), FALSE, now(), now())
        ON CONFLICT (user_id, game_id) DO NOTHING
        """, nativeQuery = true)
    int insertFromDto(@Param("dto") OwnedGameRequestDto dto);

    // UPDATE: JPQL 가능 (EmbeddedId 경로 지정)
    @Modifying
    @Query("""
        UPDATE OwnedGame og
           SET og.playtime2weeks = COALESCE(:#{#dto.playtime2weeks}, 0),
               og.playtimeForever = COALESCE(:#{#dto.playtimeForever}, 0),
               og.isDeleted = FALSE
         WHERE og.id.userId = :#{#dto.userId}
           AND og.id.gameId = :#{#dto.gameId}
        """)
    int updateFromDto(@Param("dto") OwnedGameRequestDto dto);
}
