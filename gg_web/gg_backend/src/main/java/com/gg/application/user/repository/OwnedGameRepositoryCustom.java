package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface OwnedGameRepositoryCustom {
    Page<OwnedGameListResponseDto> searchOwnedGames(Integer userId, GameListRequestDto req, Pageable pageable, boolean applyFilter);
}

