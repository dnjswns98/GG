package com.gg.application.game.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.querydsl.core.Tuple;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface GameRepositoryCustom {
    Optional<GameDetailResponseDto> findGameBase(long gameId);
    List<Tuple> findAttributes(long gameId);
    Page<GameListResponseDto> searchGame(GameListRequestDto req, Pageable pageable);
    List<Long> findGameIdsByGenresAndTags(List<String> genres, List<String> tags);
}
