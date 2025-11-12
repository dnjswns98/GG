package com.gg.application.user.repository;

import com.gg.application.user.dto.request.OwnedGameListInfoDto;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.entity.OwnedGame;
import com.gg.application.user.entity.OwnedGameId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OwnedGameRepository extends JpaRepository<OwnedGame, OwnedGameId>, OwnedGameRepositoryCustom {

    List<OwnedGame> findByIdUserIdAndIdGameIdIn(Integer userId, Collection<Long> gameIds);

    @Query("""
        select new com.gg.application.user.dto.request.OwnedGameListInfoDto(
            g.id,
            g.gameName,
            cast(function('round',
                    coalesce( (select avg(r.rating) from Review r where r.game.id = g.id), 0
            ), 1) as float),
            g.likeCount,
            og.playtime2weeks,
            og.playtimeForever,
            g.headerImage
        )
        from OwnedGame og
        join og.game g
        where og.user.userId = :userId
          and og.isDeleted = false
        """)
    List<OwnedGameListInfoDto> findDtoByUserIdAndGameId(@Param("userId") Integer userId);

    @Modifying
    @Query(value = """
        INSERT INTO owned_games
            (user_id, game_id, playtime_2weeks, playtime_forever, is_deleted, created_at, updated_at)
        VALUES
            (:#{#dto.userId}, :#{#dto.gameId}, COALESCE(:#{#dto.playtime2weeks},0), COALESCE(:#{#dto.playtimeForever},0), FALSE, now(), now())
        ON CONFLICT (user_id, game_id) DO NOTHING
        """, nativeQuery = true)
    int insertFromDto(@Param("dto") OwnedGameRequestDto dto);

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


    Optional<OwnedGame> findByUser_UserIdAndGame_Id(Integer userId, Long gameId);

    @Query(value = """
        select a.name as genre, count(*) as cnt, sum(og.playtime_forever) as totalPlaytime, sum(og.playtime_2weeks) as recentPlaytime
        from owned_games og
        join game_attributes ga on ga.game_id = og.game_id
        join attributes a on a.attribute_id = ga.attribute_id
        where og.user_id = :userId
          and a.type = 'genre'
        group by a.name
    """, nativeQuery = true)
    List<Object[]> findOwnedGenreCounts(@Param("userId") Integer userId);

}
