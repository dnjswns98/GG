package com.gg.application.user.service;

import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.entity.OwnedGame;
import com.gg.application.user.entity.User;
import com.gg.application.user.repository.OwnedGameRepository;
import com.gg.application.user.repository.UserRepository;
import com.gg.common.steam.SteamApiClient;
import com.gg.config.security.CustomUserDetails;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class OwnedGameService {

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final OwnedGameRepository ownedGameRepository;
    private final SteamApiClient steamApiClient;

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
