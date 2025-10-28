package com.gg.application.game.repository;

import com.gg.application.game.dto.response.GameResponseDto;
import com.gg.application.game.entity.Game;
import com.querydsl.core.Tuple;

import java.util.List;
import java.util.Optional;

public interface GameRepositoryCustom {
    Optional<GameResponseDto> findGameBase(long gameId);
    List<Tuple> findAttributes(long gameId);
}
