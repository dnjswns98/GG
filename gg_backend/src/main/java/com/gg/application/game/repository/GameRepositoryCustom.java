package com.gg.application.game.repository;

import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.querydsl.core.Tuple;

import java.util.List;
import java.util.Optional;

public interface GameRepositoryCustom {
    Optional<GameDetailResponseDto> findGameBase(long gameId);
    List<Tuple> findAttributes(long gameId);
}
