package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.user.dto.response.LikeGameResponseDto;

import java.util.List;

public interface LikeGameRepositoryCustom {
    List<LikeGameResponseDto> searchLikeGames(Integer userId, GameListRequestDto req, boolean applyFilter);
}

