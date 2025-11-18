package com.gg.application.game.service;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.dto.response.GameMediaResponseDto;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.dto.response.PlayerRankingResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.game.repository.MediaRepository;
import com.gg.application.game.repository.MediaTypeUrlProjection;
import com.gg.common.exception.NotFoundException;
import com.gg.config.security.CustomUserDetails;
import com.querydsl.core.Tuple;
import jakarta.annotation.Nullable;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static com.gg.application.game.entity.QAttribute.attribute;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class GameService {

    private static final Logger log = LoggerFactory.getLogger(GameService.class);

    private final GameRepository gameRepository;
    private final MediaRepository mediaRepository;
    private final StringRedisTemplate redisTemplate;
    private final GameCacheService gameCacheService;
    private final SortResolver sortResolver = new SortResolver();

    // 비로그인(guest) ⇒ 필터 적용(true)
    // 로그인 ⇒ users.tag_filter_enabled == true ⇒ 필터 적용(true)
    private boolean shouldApplyTagFilter(@Nullable CustomUserDetails user) {
        if (user == null) return true; // 비로그인

        // 로그인 → Redis 캐시에서 tag_filter_enabled 조회
        Boolean enabled = gameCacheService.getTagFilterEnabled(user.getUserId());
        // DB 값이 true이면 필터 적용, null 또는 false면 미적용
        return enabled != null ? enabled : true;
    }

    public GameDetailResponseDto getGameDetail(long gameId) {
        // 캐시에서 먼저 조회
        GameDetailResponseDto cached = gameCacheService.getCachedGameDetail(gameId);
        if (cached != null) {
            return cached;
        }

        // 캐시에 없으면 DB에서 조회
        GameDetailResponseDto dto = gameRepository.findGameBase(gameId)
                .orElseThrow(() -> new NotFoundException("게임을 찾을 수 없습니다."));

        List<Tuple> attrs = gameRepository.findAttributes(gameId);
        Map<String, List<String>> byType = groupByType(attrs);

        List<MediaTypeUrlProjection> mediaRows = mediaRepository.findMediaUrlsByGameId(gameId);
        List<String> screenshots = new ArrayList<>();
        List<String> movies = new ArrayList<>();
        for (MediaTypeUrlProjection row : mediaRows) {
            String type = row.getType();
            if (type == null) continue;
            if ("screenshot".equalsIgnoreCase(type)) {
                screenshots.add(row.getUrl());
            } else if ("movie".equalsIgnoreCase(type)) {
                movies.add(row.getUrl());
            }
        }
        if (screenshots.isEmpty()) screenshots = null;
        if (movies.isEmpty()) movies = null;

        // DTO 새로 생성 (모든 필드 + attributes 채워서)
        GameDetailResponseDto result = new GameDetailResponseDto(
                dto.getGameId(), dto.getGameName(), dto.getReleaseDate(),
                dto.getGameInitialPrice(), dto.getGameDiscount(), dto.getGameFinalPrice(),
                dto.getGameDescription(), dto.getPositive(), dto.getNegative(),
                dto.getIsWindow(), dto.getIsMac(), dto.getIsLinux(),
                dto.getAveragePlaytime2weeks(), dto.getAveragePlaytimeForever(),
                dto.getPeakCcu(), dto.getRating(), dto.getLikeCount(),
                byType.getOrDefault("developer", List.of()),
                byType.getOrDefault("publisher", List.of()),
                byType.getOrDefault("genre", List.of()),
                byType.getOrDefault("tag", List.of()),
                byType.getOrDefault("category", List.of()),
                byType.getOrDefault("language", List.of()),
                dto.getHeaderImage(),
                screenshots, movies
        );

        // 캐시에 저장
        gameCacheService.setCachedGameDetail(gameId, result);

        return result;
    }

    public PageResponse<GameListResponseDto> getGames(GameListRequestDto req, int page, int size, String sort, String order, @Nullable CustomUserDetails user) {
        // 검색어 길이 검증
        if (req != null && req.getQ() != null && req.getQ().length() > 50) {
            throw new IllegalArgumentException("검색어는 50자 이하여야 합니다.");
        }
        
        int p = page < 0 ? 0 : page;
        int s = size < 1 ? 20 : Math.min(size, 100);

        Sort resolvedSort = sortResolver.resolve(sort, order);
        Pageable pageable = PageRequest.of(p, s, resolvedSort);

        boolean apply = shouldApplyTagFilter(user);

        Page<GameListResponseDto> result = gameRepository.searchGame(req, pageable, apply);
        String sortKey = sortResolver.normalizeKey(sort);
        String sortOrder = sortResolver.normalizeOrder(order);

        return PageResponse.of(result, sortKey, sortOrder);
    }

    public GameMediaResponseDto getGameMedia(long gameId) {
        // 캐시에서 먼저 조회
        GameMediaResponseDto cached = gameCacheService.getCachedGameMedia(gameId);
        if (cached != null) {
            return cached;
        }

        // 캐시에 없으면 DB에서 조회
        String headerImage = gameRepository.findHeaderImageById(gameId).orElse(null);
        List<String> screenshots = mediaRepository.findScreenshotsById(gameId).orElse(null);
        List<String> movies = mediaRepository.findMoviesById(gameId).orElse(null);

        GameMediaResponseDto result = GameMediaResponseDto.builder()
                .gameId(gameId)
                .headerImage(headerImage)
                .screenshots(screenshots)
                .movies(movies)
                .build();

        // 캐시에 저장
        gameCacheService.setCachedGameMedia(gameId, result);

        return result;
    }

    public PageResponse<PlayerRankingResponseDto> getPlayerRankings(String group, int page, int size) {
        int p = page < 0 ? 0 : page;
        int s = size < 1 ? 20 : Math.min(size, 100);
        
        String key = "player_rankings";
        long groupLimit = resolveGroupLimit(group);
        log.info("Redis 랭킹 조회 시작: key={}, group={}, page={}, size={}", key, group, p, s);
        
        // Redis Sorted Set에서 전체 랭킹 조회 (group 파라미터로 필터링)
        Long totalElements = 0L;
        Set<ZSetOperations.TypedTuple<String>> gameIdTuples;
        try {
            ZSetOperations<String, String> zSetOps = redisTemplate.opsForZSet();

            // 전체 개수 조회
            totalElements = zSetOps.zCard(key);
            if (totalElements == null || totalElements == 0) {
                log.warn("Redis에서 데이터를 찾을 수 없습니다: key={}. Redis에 키가 존재하는지 확인하세요.", key);
                return createEmptyPageResponse(p, s);
            }

            // group 파라미터에 따라 조회 범위 제한 (top100/top500/top1000/all)
            if (groupLimit > 0) {
                totalElements = Math.min(totalElements, groupLimit);
            }

            if (totalElements == 0) {
                return createEmptyPageResponse(p, s);
            }

            // 페이지네이션 범위 계산
            long start = (long) p * s;
            if (start >= totalElements) {
                return createEmptyPageResponse(p, s);
            }

            long end = start + s - 1;
            if (groupLimit > 0) {
                end = Math.min(end, groupLimit - 1);
            }

            if (end < start) {
                return createEmptyPageResponse(p, s);
            }

            // Redis Sorted Set에서 페이지네이션 범위 조회 (score = player_count 포함)
            gameIdTuples = zSetOps.reverseRangeWithScores(key, start, end);

            log.info("Redis 조회 결과: key={}, totalElements={}, gameIds size={}", key, totalElements, gameIdTuples != null ? gameIdTuples.size() : 0);

            if (gameIdTuples == null || gameIdTuples.isEmpty()) {
                return createEmptyPageResponse(p, s);
            }
        } catch (Exception e) {
            log.error("Redis 조회 중 오류 발생: key={}, error={}", key, e.getMessage(), e);
            return createEmptyPageResponse(p, s);
        }

        // 게임 ID와 player_count 매핑 생성 (Sorted Set의 score에서 직접 가져옴)
        List<Long> gameIds = new ArrayList<>();
        Map<Long, Integer> gameIdToPlayerCount = new HashMap<>();
        for (ZSetOperations.TypedTuple<String> tuple : gameIdTuples) {
            try {
                Long gameId = Long.parseLong(tuple.getValue());
                Integer playerCount = tuple.getScore() != null ? tuple.getScore().intValue() : 0;
                gameIds.add(gameId);
                gameIdToPlayerCount.put(gameId, playerCount);
            } catch (NumberFormatException e) {
                log.warn("게임 ID 파싱 실패: gameIdString={}", tuple.getValue());
            }
        }

        // DB에서 게임 정보 일괄 조회
        List<Game> games = gameRepository.findAllById(gameIds);
        Map<Long, Game> gameMap = new HashMap<>();
        for (Game game : games) {
            gameMap.put(game.getId(), game);
        }

        // genres 일괄 조회
        List<GameIdNamePair> genrePairs = gameRepository.findAttributeNamebyGameIdAndType(gameIds, AttributeType.genre);
        Map<Long, List<String>> gameIdToGenres = new HashMap<>();
        for (GameIdNamePair pair : genrePairs) {
            gameIdToGenres.computeIfAbsent(pair.getGameId(), k -> new ArrayList<>()).add(pair.getName());
        }

        // DTO 생성
        List<PlayerRankingResponseDto> rankings = new ArrayList<>();
        int rank = (int) ((long) p * s) + 1; // 페이지네이션에 맞는 rank 계산
        for (Long gameId : gameIds) {
            Game game = gameMap.get(gameId);
            if (game == null) {
                continue; // 게임이 DB에 없으면 스킵
            }

            rankings.add(PlayerRankingResponseDto.builder()
                    .gameId(gameId)
                    .playerCount(gameIdToPlayerCount.get(gameId))
                    .rank(rank++)
                    .gameName(game.getGameName())
                    .gameInitialPrice(game.getGameInitialPrice())
                    .gameDiscount(game.getGameDiscount())
                    .gameFinalPrice(game.getGameFinalPrice())
                    .rating(game.getAvgRating() != null ? game.getAvgRating() : 0.0f)
                    .headerImage(game.getHeaderImage())
                    .genres(gameIdToGenres.getOrDefault(gameId, List.of()))
                    .build());
        }

        // Page 객체 생성
        Pageable pageable = PageRequest.of(p, s);
        Page<PlayerRankingResponseDto> resultPage = new PageImpl<>(rankings, pageable, totalElements);
        
        // PageResponse로 변환 (sort와 order는 랭킹이므로 고정)
        return PageResponse.of(resultPage, "playerCount", "desc");
    }

    @Transactional(readOnly = true)
    public Float getGameRating(Long gameId) {
        if (gameId == null) return null;
        Float rating = gameRepository.findAvgRatingByGameId(gameId);
        return rating != null ? rating : 0.0f;
    }

    @Transactional(readOnly = true)
    public Map<Long, Float> getGameRatings(List<Long> gameIds) {
        Map<Long, Float> result = new HashMap<>();
        if (gameIds == null || gameIds.isEmpty()) {
            return result;
        }

        List<Object[]> ratings = gameRepository.findAvgRatingsByGameIds(gameIds);
        for (Object[] row : ratings) {
            Long id = ((Number) row[0]).longValue();
            Float rating = row[1] != null ? ((Number) row[1]).floatValue() : 0.0f;
            result.put(id, rating);
        }

        for (Long gameId : gameIds) {
            result.putIfAbsent(gameId, 0.0f);
        }

        return result;
    }

    @Transactional
    public void refreshGameRating(Long gameId) {
        if (gameId == null) return;
        Float rating = gameRepository.calculateAvgRatingFromReviews(gameId);
        Float normalized = rating != null ? rating : 0.0f;
        gameRepository.updateAvgRating(gameId, normalized);
        log.debug("avg_rating 갱신: gameId={}, rating={}", gameId, normalized);
    }

    private PageResponse<PlayerRankingResponseDto> createEmptyPageResponse(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<PlayerRankingResponseDto> emptyPage = new PageImpl<>(List.of(), pageable, 0);
        return PageResponse.of(emptyPage, "playerCount", "desc");
    }

    private Map<String, List<String>> groupByType(List<Tuple> rows) {
        Map<String, List<String>> map = new HashMap<>();
        for (Tuple t : rows) {
            AttributeType typeEnum = t.get(attribute.type); // Enum 꺼내기
            String type = typeEnum.name();
            String name = t.get(attribute.name);
            map.computeIfAbsent(type, k -> new ArrayList<>()).add(name);
        }
        return map;
    }

    private long resolveGroupLimit(String group) {
        if (group == null) {
            return -1L;
        }
        return switch (group.toLowerCase(Locale.ROOT)) {
            case "top100" -> 100L;
            case "top500" -> 500L;
            case "top1000" -> 1000L;
            default -> -1L;
        };
    }

    static final class SortResolver {

        Sort resolve(String sortKey, String order) {
            String normalizedKey = normalizeKey(sortKey);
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
                case "averageplaytimeforever":
                    return Sort.by(dir, "averagePlaytimeForever");
                default:
                    // 기본 정렬: 출시일 DESC
                    return Sort.by(Sort.Direction.DESC, "releaseDate");
            }
        }

        String normalizeKey(String key) {
            if (key == null || key.isBlank()) return "releaseDate";
            return key;
        }

        String normalizeOrder(String order) {
            if (order == null || order.isBlank()) return "desc";
            return order.toLowerCase();
        }

        Sort.Direction parseDirection(String order) {
            String normalized = normalizeOrder(order);
            return "asc".equals(normalized) ? Sort.Direction.ASC : Sort.Direction.DESC;
        }
    }
}
