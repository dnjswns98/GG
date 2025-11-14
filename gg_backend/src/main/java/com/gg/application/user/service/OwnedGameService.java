package com.gg.application.user.service;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.dto.request.OwnedGameListInfoDto;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.gg.application.user.repository.OwnedGameRepository;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.game.service.GameCacheService;
import com.gg.common.steam.SteamApiClient;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class OwnedGameService {

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final OwnedGameRepository ownedGameRepository;
    private final SteamApiClient steamApiClient;
    private final GameCacheService gameCacheService;

    @Transactional(readOnly = true)
    public PageResponse<OwnedGameListResponseDto> getOwnedGames(
            CustomUserDetails userDetails,
            GameListRequestDto req,
            int page,
            int size,
            String sort,
            String order) {
        // 검색어 길이 검증
        if (req != null && req.getQ() != null && req.getQ().length() > 50) {
            throw new IllegalArgumentException("검색어는 50자 이하여야 합니다.");
        }
        
        Integer userId = userDetails.getUserId();
        int p = page < 0 ? 0 : page;
        int s = size < 1 ? 20 : Math.min(size, 100);

        // 정렬 처리
        Sort resolvedSort = resolveOwnedGameSort(sort, order);
        Pageable pageable = PageRequest.of(p, s, resolvedSort);

        // 필터 적용 여부 확인
        boolean applyFilter = shouldApplyTagFilter(userDetails);

        Page<OwnedGameListResponseDto> result = ownedGameRepository.searchOwnedGames(userId, req, pageable, applyFilter);
        String sortKey = normalizeSortKey(sort);
        String sortOrder = normalizeOrder(order);

        return PageResponse.of(result, sortKey, sortOrder);
    }

    private boolean shouldApplyTagFilter(CustomUserDetails user) {
        if (user == null) return true;
        Boolean enabled = gameCacheService.getTagFilterEnabled(user.getUserId());
        return enabled != null ? enabled : true;
    }

    private Sort resolveOwnedGameSort(String sortKey, String order) {
        String normalizedKey = normalizeSortKey(sortKey);
        Sort.Direction dir = parseDirection(order);

        switch (normalizedKey.toLowerCase()) {
            case "price":
            case "gamefinalprice":
                return Sort.by(dir, "gameFinalPrice");
            case "releasedate":
                return Sort.by(dir, "releaseDate");
            case "like":
            case "likecount":
                return Sort.by(dir, "likeCount");
            case "rating":
                return Sort.by(dir, "rating");
            case "ownedplaytimeforever":
                return Sort.by(dir, "playtimeForever");
            default:
                return Sort.by(Sort.Direction.DESC, "playtimeForever");
        }
    }

    private String normalizeSortKey(String key) {
        if (key == null || key.isBlank()) return "ownedPlaytimeForever";
        return key;
    }

    private String normalizeOrder(String order) {
        if (order == null || order.isBlank()) return "desc";
        return order.toLowerCase();
    }

    private Sort.Direction parseDirection(String order) {
        String normalized = normalizeOrder(order);
        return "asc".equals(normalized) ? Sort.Direction.ASC : Sort.Direction.DESC;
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
                        .headerImage(c.getHeaderImage())
                        .genres(genresMap.getOrDefault(c.getGameId(), List.of()))
                        .build())
                .toList();
    }

    @Async("steamSyncExecutor")
    public void syncOwnedGames(CustomUserDetails userDetails) {
        try {
            Integer userId = userDetails.getUserId();

            // 사용자 steamId 확인 (없으면 중단)
            var user = userRepository.findBySteamId(userDetails.getSteamId())
                    .orElseThrow(() -> new IllegalArgumentException("Steam Id not found"));
            Long steamId = user.getSteamId();  // Long 사용 (SteamApiClient 시그니처에 맞춤)

            // 1) Steam API → 요청 DTO 리스트
            List<OwnedGameRequestDto> list = steamApiClient.getOwnedGames(userId, steamId);
            log.info("Steam API에서 가져온 게임 수: userId={}, steamId={}, count={}", userId, steamId, list.size());
            if (list.isEmpty()) return;

            // 2) games 존재하는 appId만 허용 (사전 로딩)
            Set<Long> appIds = list.stream()
                    .map(OwnedGameRequestDto::getGameId)
                    .collect(Collectors.toSet());

            // Redis 캐시에서 조회
            Boolean cached = gameCacheService.getTagFilterEnabled(userId);
            Boolean enabled = cached != null ? cached : true;

            Set<Long> allowedAppIds = gameRepository.findAllowedAppIdsExcludingThreeTags(appIds, enabled);
            log.info("DB에 존재하는 게임 수: userId={}, total={}, allowed={}", userId, appIds.size(), allowedAppIds.size());
            if (allowedAppIds.isEmpty()) return;

            Map<Long, Game> gameMap = gameRepository.findAllById(allowedAppIds).stream()
                    .collect(Collectors.toMap(Game::getId, g -> g));

            // 3) 기존 owned_games 미리 조회 (존재 여부만)
            Set<Long> existingIds = ownedGameRepository
                    .findByIdUserIdAndIdGameIdIn(userId, allowedAppIds).stream()
                    .map(og -> og.getId().getGameId())
                    .collect(Collectors.toSet());

            // 4) 배치 처리: INSERT와 UPDATE를 분리하여 배치 크기로 나눠 처리
            List<OwnedGameRequestDto> toInsert = new ArrayList<>();
            List<OwnedGameRequestDto> toUpdate = new ArrayList<>();
            
            for (OwnedGameRequestDto dto : list) {
                if (!gameMap.containsKey(dto.getGameId())) continue; // games에 없으면 무시
                
                if (existingIds.contains(dto.getGameId())) {
                    toUpdate.add(dto);
                } else {
                    toInsert.add(dto);
                }
            }
            
            // 배치 크기로 나눠서 INSERT 처리 (배치 크기: 100)
            int batchSize = 100;
            log.info("동기화 시작: userId={}, INSERT={}, UPDATE={}", userId, toInsert.size(), toUpdate.size());
            for (int i = 0; i < toInsert.size(); i += batchSize) {
                int end = Math.min(i + batchSize, toInsert.size());
                List<OwnedGameRequestDto> batch = toInsert.subList(i, end);
                for (OwnedGameRequestDto dto : batch) {
                    ownedGameRepository.insertFromDto(dto);
                }
            }
            
            // 배치 크기로 나눠서 UPDATE 처리 (배치 크기: 100)
            for (int i = 0; i < toUpdate.size(); i += batchSize) {
                int end = Math.min(i + batchSize, toUpdate.size());
                List<OwnedGameRequestDto> batch = toUpdate.subList(i, end);
                for (OwnedGameRequestDto dto : batch) {
                    ownedGameRepository.updateFromDto(dto);
                }
            }
            log.info("동기화 완료: userId={}, INSERT={}, UPDATE={}", userId, toInsert.size(), toUpdate.size());
        } catch (Exception e) {
            log.error("Async Steam sync failed. userId={}", userDetails.getUserId(), e);
        }
    }

    public void syncOwnedGamesDevelopers(Long steamId, Integer userId) {

        // 1) Steam API → 요청 DTO 리스트
        List<OwnedGameRequestDto> list = steamApiClient.getOwnedGames(userId, steamId);
        if (list.isEmpty()) return;

        // games 존재하는 appId만 허용
        var appIds = list.stream().map(OwnedGameRequestDto::getGameId).collect(Collectors.toSet());

        // Redis 캐시에서 조회
        Boolean cached = gameCacheService.getTagFilterEnabled(userId);
        boolean enabled = cached != null ? cached : true;

        Set<Long> allowedAppIds = gameRepository.findAllowedAppIdsExcludingThreeTags(appIds, enabled);
        if (allowedAppIds.isEmpty()) return;

        var gameMap = gameRepository.findAllById(allowedAppIds).stream()
                .collect(Collectors.toMap(Game::getId, g -> g));

        // 기존 owned_games 미리 조회
        var existingMap = ownedGameRepository.findByIdUserIdAndIdGameIdIn(userId, allowedAppIds).stream()
                .collect(Collectors.toMap(og -> og.getId().getGameId(), og -> Boolean.TRUE));

        // 배치 처리: INSERT와 UPDATE를 분리하여 배치 크기로 나눠 처리
        List<OwnedGameRequestDto> toInsert = new ArrayList<>();
        List<OwnedGameRequestDto> toUpdate = new ArrayList<>();
        
        for (var dto : list) {
            if (!gameMap.containsKey(dto.getGameId())) continue;  // games에 없으면 무시

            if (existingMap.containsKey(dto.getGameId())) {
                toUpdate.add(dto);
            } else {
                toInsert.add(dto);
            }
        }
        
        // 배치 크기로 나눠서 INSERT 처리 (배치 크기: 100)
        int batchSize = 100;
        for (int i = 0; i < toInsert.size(); i += batchSize) {
            int end = Math.min(i + batchSize, toInsert.size());
            List<OwnedGameRequestDto> batch = toInsert.subList(i, end);
            for (OwnedGameRequestDto dto : batch) {
                ownedGameRepository.insertFromDto(dto);
            }
        }
        
        // 배치 크기로 나눠서 UPDATE 처리 (배치 크기: 100)
        for (int i = 0; i < toUpdate.size(); i += batchSize) {
            int end = Math.min(i + batchSize, toUpdate.size());
            List<OwnedGameRequestDto> batch = toUpdate.subList(i, end);
            for (OwnedGameRequestDto dto : batch) {
                ownedGameRepository.updateFromDto(dto);
            }
        }
    }

}
