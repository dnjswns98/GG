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
public interface LikeGameRepository extends JpaRepository<LikeGame, LikeGameId>, LikeGameRepositoryCustom {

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
    // 단일 쿼리로 like_games 추가와 games.like_count 증가를 원자적으로 처리
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            value = """
              WITH inserted AS (
                INSERT INTO like_games (user_id, game_id)
                VALUES (:userId, :gameId)
                ON CONFLICT (user_id, game_id) DO NOTHING
                RETURNING game_id
              )
              UPDATE games 
              SET like_count = like_count + 1, updated_at = NOW()
              WHERE game_id = :gameId 
                AND EXISTS (SELECT 1 FROM inserted)
              """,
            nativeQuery = true
    )
    int insertIfNotExists(Integer userId, Long gameId);

    // 삭제: 없으면 0행 반환(idempotent)
    // 단일 쿼리로 like_games 삭제와 games.like_count 감소를 원자적으로 처리
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(
            value = """
              WITH deleted AS (
                DELETE FROM like_games 
                WHERE user_id = :userId AND game_id = :gameId
                RETURNING game_id
              )
              UPDATE games 
              SET like_count = GREATEST(like_count - 1, 0), updated_at = NOW()
              WHERE game_id = :gameId 
                AND EXISTS (SELECT 1 FROM deleted)
              """,
            nativeQuery = true
    )
    int deleteByIds(Integer userId, Long gameId);
}

