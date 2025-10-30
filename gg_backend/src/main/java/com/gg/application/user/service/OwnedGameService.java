package com.gg.application.user.service;

import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.dto.request.OwnedGameListInfoDto;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.gg.application.user.repository.OwnedGameRepository;
import com.gg.application.user.repository.UserRepository;
import com.gg.common.steam.SteamApiClient;
import com.gg.config.security.CustomUserDetails;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class OwnedGameService {

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final OwnedGameRepository ownedGameRepository;
    private final SteamApiClient steamApiClient;

    @Transactional(readOnly = true)
    public List<OwnedGameListResponseDto> getOwnedGames(CustomUserDetails userDetails) {
        Integer userId = userDetails.getUserId();

        List<OwnedGameListInfoDto> cores = ownedGameRepository.findDtoByUserIdAndGameId(userId);
        if (cores.isEmpty()) return List.of();

        List<Long> gameIds = cores.stream().map(game -> game.getGameId()).toList();
        List<GameIdNamePair> pairs = gameRepository.findAttributeNamebyGameIdAndType(gameIds, AttributeType.genre);
        Map<Long, List<String>> genresMap = pairs.stream()
                .collect(Collectors.groupingBy(
                        GameIdNamePair::getGameId,
                        Collectors.mapping(GameIdNamePair::getName, Collectors.toList())
                ));

        return cores.stream()
                .map(c -> OwnedGameListResponseDto.builder()
                        .gameId(c.getGameId())
                        .gameName(c.getGameName())
                        .rating(c.getRating())
                        .likeCount(c.getLikeCount())
                        .playtime2weeks(c.getPlaytime2weeks())
                        .playtimeForever(c.getPlaytimeForever())
                        .genres(genresMap.getOrDefault(c.getGameId(), List.of()))
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OwnedGameListResponseDto> getOwnedGamesDeveloper(Integer userId) {

        List<OwnedGameListInfoDto> cores = ownedGameRepository.findDtoByUserIdAndGameId(userId);
        if (cores.isEmpty()) return List.of();

        List<Long> gameIds = cores.stream().map(game -> game.getGameId()).toList();
        List<GameIdNamePair> pairs = gameRepository.findAttributeNamebyGameIdAndType(gameIds, AttributeType.genre);
        Map<Long, List<String>> genresMap = pairs.stream()
                .collect(Collectors.groupingBy(
                        GameIdNamePair::getGameId,
                        Collectors.mapping(GameIdNamePair::getName, Collectors.toList())
                ));

        return cores.stream()
                .map(c -> OwnedGameListResponseDto.builder()
                        .gameId(c.getGameId())
                        .gameName(c.getGameName())
                        .rating(c.getRating())
                        .likeCount(c.getLikeCount())
                        .playtime2weeks(c.getPlaytime2weeks())
                        .playtimeForever(c.getPlaytimeForever())
                        .genres(genresMap.getOrDefault(c.getGameId(), List.of()))
                        .build())
                .toList();
    }

    public void syncOwnedGames(CustomUserDetails userDetails) {

        Integer userId = userDetails.getUserId();

        Long steamId = userRepository.findBySteamId(userDetails.getSteamId())
                .orElseThrow(() -> new IllegalArgumentException("Steam Id not found")).getSteamId();

        // 1) Steam API → 요청 DTO 리스트
        List<OwnedGameRequestDto> list = steamApiClient.getOwnedGames(userId, steamId);
        if (list.isEmpty()) return;

        // games 존재하는 appId만 허용
        var appIds = list.stream().map(OwnedGameRequestDto::getGameId).collect(Collectors.toSet());
        var gameMap = gameRepository.findAllById(appIds).stream()
                .collect(Collectors.toMap(Game::getId, g -> g));

        // 기존 owned_games 미리 조회
        var existingMap = ownedGameRepository.findByIdUserIdAndIdGameIdIn(userId, appIds).stream()
                .collect(Collectors.toMap(og -> og.getId().getGameId(), og -> Boolean.TRUE));

        // 개별 처리: 엔티티 생성/세터 금지 → 레포지토리 쿼리만 호출
        for (var dto : list) {
            if (!gameMap.containsKey(dto.getGameId())) continue;  // games에 없으면 무시

            if (existingMap.containsKey(dto.getGameId())) {
                updateOwnedGame(dto);  // JPQL update
            } else {
                insertOwnedGame(dto);  // native insert
            }
        }
    }

    public void syncOwnedGamesDevelopers(Long steamId, Integer userId) {

        // 1) Steam API → 요청 DTO 리스트
        List<OwnedGameRequestDto> list = steamApiClient.getOwnedGames(userId, steamId);
        if (list.isEmpty()) return;

        // games 존재하는 appId만 허용
        var appIds = list.stream().map(OwnedGameRequestDto::getGameId).collect(Collectors.toSet());
        var gameMap = gameRepository.findAllById(appIds).stream()
                .collect(Collectors.toMap(Game::getId, g -> g));

        // 기존 owned_games 미리 조회
        var existingMap = ownedGameRepository.findByIdUserIdAndIdGameIdIn(userId, appIds).stream()
                .collect(Collectors.toMap(og -> og.getId().getGameId(), og -> Boolean.TRUE));

        // 개별 처리: 엔티티 생성/세터 금지 → 레포지토리 쿼리만 호출
        for (var dto : list) {
            if (!gameMap.containsKey(dto.getGameId())) continue;  // games에 없으면 무시

            if (existingMap.containsKey(dto.getGameId())) {
                updateOwnedGame(dto);  // JPQL update
            } else {
                insertOwnedGame(dto);  // native insert
            }
        }
    }

    // ====== 엔티티 조작 없이 레포지토리 쿼리만 호출 ======
    private void insertOwnedGame(OwnedGameRequestDto dto) {
        ownedGameRepository.insertFromDto(dto);
    }

    private void updateOwnedGame(OwnedGameRequestDto dto) {
        ownedGameRepository.updateFromDto(dto);
    }
}
