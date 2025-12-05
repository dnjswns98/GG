package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface OwnedGameRepositoryCustom {
    Page<OwnedGameListResponseDto> searchOwnedGames(Integer userId, GameListRequestDto req, Pageable pageable, boolean applyFilter);

    // 배치 Insert
    void batchInsertOwnedGames(List<OwnedGameRequestDto> dtos);

    // 배치 Update
    void batchUpdateOwnedGames(List<OwnedGameRequestDto> dtos);
}

