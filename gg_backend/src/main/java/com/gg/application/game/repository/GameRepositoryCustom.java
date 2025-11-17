package com.gg.application.game.repository;

import com.gg.application.akinator.dto.GameCriteria;
import com.gg.application.akinator.dto.UserPreferences;
import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.dsl.NumberExpression;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface GameRepositoryCustom {
    NumberExpression<Float> avgRating();
    Optional<GameDetailResponseDto> findGameBase(long gameId);
    List<Tuple> findAttributes(long gameId);
    List<Long> findGameIdsByGenresAndTags(List<String> genres, List<String> tags);
    List<GameCriteria> findGamesWithAttributes(List<Long> gameIds, UserPreferences userPreferences);
    Page<GameListResponseDto> searchGame(GameListRequestDto req, Pageable pageable, boolean applyFilter);
    Set<Long> findAllowedAppIdsExcludingThreeTags(Set<Long> appIds, boolean applyFilter);
}
