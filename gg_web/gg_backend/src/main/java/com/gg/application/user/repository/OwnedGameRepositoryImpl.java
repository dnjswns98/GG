package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.service.GameCacheService;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import com.gg.common.query.GameFilterPredicates;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Order;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.ComparableExpressionBase;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.PreparedStatement;
import java.util.*;
import java.util.stream.Collectors;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;
import static com.gg.application.user.entity.QOwnedGame.ownedGame;

@Repository
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class OwnedGameRepositoryImpl implements OwnedGameRepositoryCustom {

    private final JdbcTemplate jdbcTemplate;
    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;
    @Lazy
    private final GameCacheService gameCacheService;
    @Override
    public Page<OwnedGameListResponseDto> searchOwnedGames(Integer userId, GameListRequestDto req, Pageable pageable, boolean applyFilter) {
        BooleanBuilder where = buildWhereClause(userId, req, applyFilter);
        Sort sort = pageable.getSort();

        boolean needsRatingSort = isRatingSort(sort);

        // 필터 조건 기반 캐시 키 생성 (정렬은 count에 영향 없으므로 제외)
        String filterHash = generateFilterHash(userId, req, applyFilter);

        // 1) total count - 캐시에서 먼저 확인
        Long total = gameCacheService.getCachedCount(filterHash);

        if (total == null) {
            total = queryFactory
                    .select(ownedGame.count())
                    .from(ownedGame)
                    .join(ownedGame.game, game)
                    .where(where)
                    .fetchOne();

            if (total != null) {
                gameCacheService.setCachedCount(filterHash, total);
            }
        }

        long totalCount = (total == null ? 0L : total);
        if (totalCount == 0) {
            return Page.empty(pageable);
        }

        // 2) 페이지 대상 id 목록
        List<Long> pageIds;
        List<OrderSpecifier<?>> orderSpecifiers = new ArrayList<>();
        orderSpecifiers.addAll(Arrays.asList(resolveOwnedGameOrder(sort)));
        if (needsRatingSort) {
            orderSpecifiers.add(new OrderSpecifier<>(Order.DESC, game.releaseDate));
            orderSpecifiers.add(new OrderSpecifier<>(Order.ASC, ownedGame.game.id));
        }

        OrderSpecifier<?>[] orderArray = orderSpecifiers.toArray(OrderSpecifier[]::new);

        pageIds = queryFactory
                .select(ownedGame.game.id)
                .from(ownedGame)
                .join(ownedGame.game, game)
                .where(where)
                .orderBy(orderArray)
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        if (pageIds.isEmpty()) {
            return Page.empty(pageable);
        }

        // 3) 기본 데이터 조회 (pageIds 순서 유지)
        List<Tuple> baseRows = queryFactory
                .select(
                        ownedGame.game.id,
                        ownedGame.game.gameName,
                        ownedGame.game.headerImage,
                        ownedGame.playtime2weeks,
                        ownedGame.playtimeForever,
                        game.likeCount,
                        game.avgRating
                )
                .from(ownedGame)
                .join(ownedGame.game, game)
                .where(ownedGame.game.id.in(pageIds)
                        .and(ownedGame.user.userId.eq(userId))
                        .and(ownedGame.isDeleted.isFalse()))
                .fetch();

        // pageIds 순서대로 정렬
        Map<Long, Tuple> rowMap = baseRows.stream()
                .collect(Collectors.toMap(
                        row -> row.get(ownedGame.game.id),
                        row -> row
                ));
        List<Tuple> orderedRows = pageIds.stream()
                .map(rowMap::get)
                .filter(Objects::nonNull)
                .toList();

        // 4) genres 조회
        Map<Long, List<String>> genresMap = fetchGenresByGameIds(pageIds);

        // 5) DTO 리스트 생성 (likeCount와 rating은 baseRows에서 직접 가져옴)
        List<OwnedGameListResponseDto> content = orderedRows.stream()
                .map(row -> {
                    Long gameId = row.get(ownedGame.game.id);
                    Float rating = row.get(game.avgRating);
                    Integer likeCount = row.get(game.likeCount);

                    return OwnedGameListResponseDto.builder()
                            .gameId(gameId)
                            .gameName(row.get(ownedGame.game.gameName))
                            .rating(rating != null ? rating : 0.0f)
                            .likeCount(likeCount != null ? likeCount : 0)
                            .playtime2weeks(row.get(ownedGame.playtime2weeks))
                            .playtimeForever(row.get(ownedGame.playtimeForever))
                            .headerImage(row.get(ownedGame.game.headerImage))
                            .genres(genresMap.getOrDefault(gameId, List.of()))
                            .build();
                })
                .toList();

        return new PageImpl<>(content, pageable, totalCount);
    }

    @Override
    @Transactional
    public void batchInsertOwnedGames(List<OwnedGameRequestDto> dtos) {
        if (dtos.isEmpty()) return;

        String sql = """
            INSERT INTO owned_games 
            (user_id, game_id, playtime_2weeks, playtime_forever, is_deleted, created_at, updated_at) 
            VALUES (?, ?, ?, ?, FALSE, NOW(), NOW())
        """;

        jdbcTemplate.batchUpdate(sql, dtos, 100, (PreparedStatement ps, OwnedGameRequestDto dto) -> {
            ps.setInt(1, dto.getUserId());
            ps.setLong(2, dto.getGameId());
            ps.setInt(3, dto.getPlaytime2weeks());
            ps.setInt(4, dto.getPlaytimeForever());
        });
    }

    @Override
    @Transactional
    public void batchUpdateOwnedGames(List<OwnedGameRequestDto> dtos) {
        if (dtos.isEmpty()) return;

        String sql = """
            UPDATE owned_games 
            SET playtime_2weeks = ?, 
                playtime_forever = ?, 
                updated_at = NOW(),
                is_deleted = FALSE 
            WHERE user_id = ? AND game_id = ?
        """;

        jdbcTemplate.batchUpdate(sql, dtos, 100, (PreparedStatement ps, OwnedGameRequestDto dto) -> {
            ps.setInt(1, dto.getPlaytime2weeks());
            ps.setInt(2, dto.getPlaytimeForever());
            ps.setInt(3, dto.getUserId());
            ps.setLong(4, dto.getGameId());
        });
    }

    private BooleanBuilder buildWhereClause(Integer userId, GameListRequestDto req, boolean applyFilter) {
        BooleanBuilder where = new BooleanBuilder();

        // 사용자 보유 게임 필터
        where.and(ownedGame.user.userId.eq(userId));
        where.and(ownedGame.isDeleted.isFalse());

        // 게임 필터
        where.and(gameFilterPredicates.excludeGamesHavingAllThreeTags(applyFilter));

        // 기본 필터 조건
        if (req.getQ() != null && !req.getQ().isBlank()) {
            where.and(game.gameName.containsIgnoreCase(req.getQ()));
        }
        if (req.getMinPrice() != null) {
            where.and(game.gameFinalPrice.goe(req.getMinPrice()));
        }
        if (req.getMaxPrice() != null) {
            where.and(game.gameFinalPrice.loe(req.getMaxPrice()));
        }
        if (req.getDiscountFrom() != null) {
            where.and(game.gameDiscount.goe(req.getDiscountFrom()));
        }
        if (req.getReleasedFrom() != null) {
            where.and(game.releaseDate.goe(req.getReleasedFrom()));
        }
        if (req.getReleasedTo() != null) {
            where.and(game.releaseDate.loe(req.getReleasedTo()));
        }

        // OS 필터
        if (req.getPlatforms() != null && !req.getPlatforms().isEmpty()) {
            BooleanBuilder os = new BooleanBuilder();
            for (String p : req.getPlatforms()) {
                if (p == null) continue;
                switch (p.toLowerCase()) {
                    case "windows" -> os.and(game.isWindow.isTrue());
                    case "mac" -> os.and(game.isMac.isTrue());
                    case "linux" -> os.and(game.isLinux.isTrue());
                }
            }
            if (os.hasValue()) {
                where.and(os);
            }
        }

        // 언어 필터
        if (req.getLanguages() != null && !req.getLanguages().isEmpty()) {
            List<String> normalized = normalizeLanguages(req.getLanguages());
            where.and(existsLanguageIn(normalized));
        }

        // 속성 필터
        if (req.getGenres() != null && !req.getGenres().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.genre, req.getGenres()));
        }
        if (req.getTags() != null && !req.getTags().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.tag, req.getTags()));
        }
        if (req.getCategories() != null && !req.getCategories().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.category, req.getCategories()));
        }

        // minRating 필터
        if (req.getMinRating() != null) {
            where.and(game.avgRating.coalesce(0.0f).goe(req.getMinRating()));
        }

        return where;
    }

    /**
     * 필터 조건을 기반으로 캐시 키용 해시를 생성합니다.
     *
     * @param userId 사용자 ID
     * @param req 필터 요청 DTO
     * @param applyFilter 태그 필터 적용 여부
     * @return 필터 조건의 해시값
     */
    private String generateFilterHash(Integer userId, GameListRequestDto req, boolean applyFilter) {
        try {
            StringBuilder sb = new StringBuilder();
            sb.append("library:");
            sb.append("userId=").append(userId).append(";");
            sb.append("applyFilter=").append(applyFilter).append(";");

            if (req.getQ() != null) sb.append("q=").append(req.getQ()).append(";");
            if (req.getMinPrice() != null) sb.append("minPrice=").append(req.getMinPrice()).append(";");
            if (req.getMaxPrice() != null) sb.append("maxPrice=").append(req.getMaxPrice()).append(";");
            if (req.getMinRating() != null) sb.append("minRating=").append(req.getMinRating()).append(";");
            if (req.getDiscountFrom() != null) sb.append("discountFrom=").append(req.getDiscountFrom()).append(";");
            if (req.getReleasedFrom() != null) sb.append("releasedFrom=").append(req.getReleasedFrom()).append(";");
            if (req.getReleasedTo() != null) sb.append("releasedTo=").append(req.getReleasedTo()).append(";");

            if (req.getPlatforms() != null && !req.getPlatforms().isEmpty()) {
                sb.append("platforms=").append(String.join(",", req.getPlatforms().stream().sorted().toList())).append(";");
            }
            if (req.getLanguages() != null && !req.getLanguages().isEmpty()) {
                sb.append("languages=").append(String.join(",", req.getLanguages().stream().sorted().toList())).append(";");
            }
            if (req.getGenres() != null && !req.getGenres().isEmpty()) {
                sb.append("genres=").append(req.getGenres().stream().sorted().map(String::valueOf).collect(Collectors.joining(","))).append(";");
            }
            if (req.getTags() != null && !req.getTags().isEmpty()) {
                sb.append("tags=").append(req.getTags().stream().sorted().map(String::valueOf).collect(Collectors.joining(","))).append(";");
            }
            if (req.getCategories() != null && !req.getCategories().isEmpty()) {
                sb.append("categories=").append(req.getCategories().stream().sorted().map(String::valueOf).collect(Collectors.joining(","))).append(";");
            }

            // SHA-256 해시 생성
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(sb.toString().getBytes(StandardCharsets.UTF_8));

            // 16진수 문자열로 변환 (처음 16자만 사용)
            StringBuilder hexString = new StringBuilder();
            for (int i = 0; i < 8; i++) {
                String hex = Integer.toHexString(0xff & hash[i]);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (Exception e) {
            // 실패 시 타임스탬프 기반 키 사용 (캐시 효과 없음)
            return "fallback_" + System.currentTimeMillis();
        }
    }

    private boolean isRatingSort(Sort sort) {
        if (sort == null || sort.isUnsorted()) {
            return false;
        }
        return sort.stream()
                .anyMatch(o -> "rating".equalsIgnoreCase(o.getProperty()));
    }

    private OrderSpecifier<?>[] resolveOwnedGameOrder(Sort sort) {
        if (sort == null || sort.isUnsorted()) {
            return new OrderSpecifier[]{
                    new OrderSpecifier<>(Order.DESC, ownedGame.playtimeForever)
            };
        }

        return sort.stream()
                .map(o -> {
                    Order order = o.isAscending() ? Order.ASC : Order.DESC;
                    String key = o.getProperty();
                    if ("rating".equalsIgnoreCase(key)) {
                        return new OrderSpecifier<>(order, game.avgRating.coalesce(0.0f));
                    }
                    ComparableExpressionBase<?> expr = toOwnedGameExpr(key);
                    if (expr == null) return null;
                    return new OrderSpecifier<>(order, expr);
                })
                .filter(Objects::nonNull)
                .toArray(OrderSpecifier[]::new);
    }

    private ComparableExpressionBase<?> toOwnedGameExpr(String key) {
        if (key == null) return null;
        switch (key.toLowerCase()) {
            case "price":
            case "gamefinalprice":
                return game.gameFinalPrice.coalesce(0);
            case "releasedate":
                return game.releaseDate;
            case "like":
            case "likecount":
                return game.likeCount;
            case "ownedplaytimeforever":
            case "playtimeforever":
                return ownedGame.playtimeForever.coalesce(0);
            default:
                return null;
        }
    }

    private Map<Long, List<String>> fetchGenresByGameIds(List<Long> gameIds) {
        if (gameIds.isEmpty()) {
            return Map.of();
        }

        List<Tuple> genreRows = queryFactory
                .select(gameAttribute.id.gameId, attribute.name)
                .from(gameAttribute)
                .join(gameAttribute.attribute, attribute)
                .where(
                        gameAttribute.id.gameId.in(gameIds)
                                .and(attribute.type.eq(AttributeType.genre))
                )
                .fetch();

        return genreRows.stream()
                .collect(Collectors.groupingBy(
                        row -> row.get(gameAttribute.id.gameId),
                        Collectors.mapping(
                                row -> row.get(attribute.name),
                                Collectors.toList()
                        )
                ));
    }

    private BooleanExpression existsAttributeIn(AttributeType type, List<Integer> attributeIds) {
        if (attributeIds == null || attributeIds.isEmpty()) return null;

        if (attributeIds.size() == 1) {
            return JPAExpressions
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(type))
                                    .and(attribute.id.eq(attributeIds.get(0)))
                    )
                    .exists();
        } else {
            BooleanExpression result = null;
            for (Integer attributeId : attributeIds) {
                BooleanExpression exists = JPAExpressions
                        .selectOne()
                        .from(gameAttribute)
                        .join(gameAttribute.attribute, attribute)
                        .where(
                                gameAttribute.id.gameId.eq(game.id)
                                        .and(attribute.type.eq(type))
                                        .and(attribute.id.eq(attributeId))
                        )
                        .exists();
                if (result == null) {
                    result = exists;
                } else {
                    result = result.and(exists);
                }
            }
            return result;
        }
    }

    private BooleanExpression existsLanguageIn(List<String> languageNames) {
        if (languageNames == null || languageNames.isEmpty()) return null;

        if (languageNames.size() == 1) {
            return JPAExpressions
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(AttributeType.language))
                                    .and(attribute.name.eq(languageNames.get(0)))
                    )
                    .exists();
        } else {
            BooleanExpression result = null;
            for (String languageName : languageNames) {
                BooleanExpression exists = JPAExpressions
                        .selectOne()
                        .from(gameAttribute)
                        .join(gameAttribute.attribute, attribute)
                        .where(
                                gameAttribute.id.gameId.eq(game.id)
                                        .and(attribute.type.eq(AttributeType.language))
                                        .and(attribute.name.eq(languageName))
                        )
                        .exists();
                if (result == null) {
                    result = exists;
                } else {
                    result = result.and(exists);
                }
            }
            return result;
        }
    }

    private List<String> normalizeLanguages(List<String> langs) {
        if (langs == null) return List.of();
        List<String> result = new ArrayList<>();
        for (String lang : langs) {
            if (lang == null) continue;
            String lower = lang.toLowerCase();

            switch (lower) {
                case "en", "영어" -> result.add("영어");
                case "ko", "한국어" -> result.add("한국어");
                case "ja", "일본어" -> result.add("일본어");
                case "zh-cn", "중국어 간체" -> result.add("중국어 간체");
                case "zh-tw", "중국어 번체" -> result.add("중국어 번체");
                default -> result.add(lang);
            }
        }
        return result;
    }
}

