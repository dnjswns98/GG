package com.gg.application.user.repository;

import com.gg.application.user.entity.LikeGame;
import com.gg.application.user.entity.LikeGameId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LikeGameRepository extends JpaRepository<LikeGame, LikeGameId> {

    @Query("select lg " +
            "from LikeGame lg " +
            "join fetch lg.game g " +
            "where lg.id.userId = :userId")
    List<LikeGame> findAllById(Integer userId);

    @Query("""
        select lg from LikeGame lg
        join fetch lg.game g
        where lg.user.userId = :userId
    """)
    List<LikeGame> findAllByUser_UserIdWithGame(@Param("userId") Integer userId);

    // 추가: 이미 있으면 아무 일도 안 함(idempotent)
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            value = """
              INSERT INTO like_games (user_id, game_id)
              VALUES (:userId, :gameId)
              ON CONFLICT (user_id, game_id) DO NOTHING
              """,
            nativeQuery = true
    )
    int insertIfNotExists(Integer userId, Long gameId);

    // 삭제: 없으면 0행 반환(idempotent)
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM LikeGame lg WHERE lg.id.userId = :userId AND lg.id.gameId = :gameId")
    int deleteByIds(Integer userId, Long gameId);
}

