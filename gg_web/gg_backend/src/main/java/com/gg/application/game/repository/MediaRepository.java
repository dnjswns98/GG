package com.gg.application.game.repository;

import com.gg.application.game.entity.Media;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MediaRepository extends JpaRepository<Media,Integer> {

    @Query("select m.url " +
            "from Media m " +
            "where m.game.id = :gameId " +
            "and m.type = 'screenshot'")
    Optional<List<String>> findScreenshotsById(@Param("gameId") Long gameId);

    @Query("select m.url " +
            "from Media m " +
            "where m.game.id = :gameId " +
            "and m.type = 'movie'")
    Optional<List<String>> findMoviesById(@Param("gameId") Long gameId);

    @Query("select m.type as type, m.url as url " +
            "from Media m " +
            "where m.game.id = :gameId " +
            "and m.type in ('screenshot','movie')")
    List<MediaTypeUrlProjection> findMediaUrlsByGameId(@Param("gameId") Long gameId);
}
