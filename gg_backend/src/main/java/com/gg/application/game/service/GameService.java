package com.gg.application.game.service;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.dto.response.GameMediaResponseDto;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.game.repository.MediaRepository;
import com.gg.application.game.repository.MediaTypeUrlProjection;
import com.gg.application.user.repository.UserRepository;
import com.gg.common.exception.NotFoundException;
import com.gg.config.security.CustomUserDetails;
import com.querydsl.core.Tuple;
import jakarta.annotation.Nullable;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.gg.application.game.entity.QAttribute.attribute;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class GameService {

    private final GameRepository gameRepository;
    private final MediaRepository mediaRepository;
    private final UserRepository userRepository;
    private final SortResolver sortResolver = new SortResolver();

    // 비로그인(guest) ⇒ 필터 적용(true)
    // 로그인 ⇒ users.tag_filter_enabled == true ⇒ 필터 적용(true)
    private boolean shouldApplyTagFilter(@Nullable CustomUserDetails user) {
        if (user == null) return true; // 비로그인

        // 로그인 → DB에서 tag_filter_enabled 조회
        Boolean enabled = userRepository.findTagFilterEnabledByUserId(user.getUserId()).orElse(true);
        // DB 값이 true이면 필터 적용, null 또는 false면 미적용
        return enabled;
    }

    public GameDetailResponseDto getGameDetail(long gameId) {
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
        return new GameDetailResponseDto(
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
    }

    public PageResponse<GameListResponseDto> getGames(GameListRequestDto req, int page, int size, String sort, String order, @Nullable CustomUserDetails user) {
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
        String headerImage = gameRepository.findHeaderImageById(gameId).orElse(null);
        List<String> screenshots = mediaRepository.findScreenshotsById(gameId).orElse(null);
        List<String> movies = mediaRepository.findMoviesById(gameId).orElse(null);

        return GameMediaResponseDto.builder()
                .gameId(gameId)
                .headerImage(headerImage)
                .screenshots(screenshots)
                .movies(movies)
                .build();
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
                case "discount":
                    return Sort.by(dir, "gameDiscount");
                case "like":
                case "likecount":
                    return Sort.by(dir, "likeCount");
                case "rating":
                    return Sort.by(dir, "rating");
                case "averageplaytime2weeks":
                    return Sort.by(dir, "averagePlaytime2weeks");
                case "averageplaytimeforever":
                    return Sort.by(dir, "averagePlaytimeForever");
                default:
                    // 기본 정렬: 최근 2주 플레이 시간 DESC
                    return Sort.by(Sort.Direction.DESC, "averagePlaytime2weeks");
            }
        }

        String normalizeKey(String key) {
            if (key == null || key.isBlank()) return "averagePlaytime2weeks";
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
