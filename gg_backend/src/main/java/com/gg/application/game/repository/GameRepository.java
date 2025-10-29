package com.gg.application.game.repository;

import com.gg.application.game.entity.Game;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GameRepository extends JpaRepository<Game, Long>, GameRepositoryCustom {

    Optional<String> findHeaderImageById(Long gameId);
}
