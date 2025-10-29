package com.gg.application.game.repository;

import com.gg.application.game.entity.Game;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface GameRepository extends JpaRepository<Game, Long>, GameRepositoryCustom {

    @Query("select g.headerImage " +
            "from Game g " +
            "where g.id = :gameId")
    Optional<String> findHeaderImageById(@Param("gameId") Long gameId);
}
