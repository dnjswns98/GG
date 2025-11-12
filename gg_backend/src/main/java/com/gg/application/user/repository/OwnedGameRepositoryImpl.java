package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import com.gg.application.game.entity.QGame;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.game.service.GameCacheService;
import com.gg.common.query.GameFilterPredicates;
import com.gg.application.user.entity.OwnedGame;
import com.gg.application.user.entity.QOwnedGame;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Order;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.ComparableExpressionBase;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;
import static com.gg.application.review.entity.QReview.review;
import static com.gg.application.user.entity.QOwnedGame.ownedGame;

@Repository
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class OwnedGameRepositoryImpl implements OwnedGameRepositoryCustom {

    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;
    private final GameRepository gameRepository;
    @Lazy
    private final GameCacheService gameCacheService;

    @Override
    public Page<OwnedGameListResponseDto> searchOwnedGames(Integer userId, GameListRequestDto req, Pageable pageable, boolean applyFilter) {
        BooleanBuilder where = buildWhereClause(userId, req, applyFilter);

        // rating이 필요한지 확인
        boolean needsRating = req.getMinRating() != null || isRatingSort(pageable.getSort());

        // 1) total count
        Long total = queryFactory
                .select(ownedGame.count())
                .from(ownedGame)
                .join(ownedGame.game, game)
                .where(where)
                .fetchOne();

        long totalCount = (total == null ? 0L : total);
        if (totalCount == 0) {
            return Page.empty(pageable);
        }

        // 2) 페이지 대상 id 목록
        List<Long> pageIds;
        if (needsRating && isRatingSort(pageable.getSort())) {
            // rating 정렬인 경우
            NumberExpression<Float> ratingSubquery = avgRating();
            Sort.Order ratingOrder = pageable.getSort().getOrderFor("rating");
            boolean isAsc = ratingOrder != null && ratingOrder.isAscending();

            pageIds = queryFactory
                    .select(ownedGame.game.id)
                    .from(ownedGame)
                    .join(ownedGame.game, game)
                    .where(where)
                    .orderBy(new OrderSpecifier<>(
                            isAsc ? Order.ASC : Order.DESC,
                            ratingSubquery
                    ))
                    .offset(pageable.getOffset())
                    .limit(pageable.getPageSize())
                    .fetch();
        } else {
            // 일반 정렬
            pageIds = queryFactory
                    .select(ownedGame.game.id)
                    .from(ownedGame)
                    .join(ownedGame.game, game)
                    .where(where)
                    .orderBy(resolveOwnedGameOrder(pageable.getSort()))
                    .offset(pageable.getOffset())
                    .limit(pageable.getPageSize())
                    .fetch();
        }

        // 3) 기본 데이터 조회
        List<Tuple> baseRows;
        if (needsRating && isRatingSort(pageable.getSort())) {
            NumberExpression<Float> ratingSubquery = avgRating();
            Sort.Order ratingOrder = pageable.getSort().getOrderFor("rating");
            boolean isAsc = ratingOrder != null && ratingOrder.isAscending();

            baseRows = queryFactory
                    .select(
                            ownedGame.game.id,
                            ownedGame.game.gameName,
                            ownedGame.game.headerImage,
                            ownedGame.playtime2weeks,
                            ownedGame.playtimeForever,
                            ratingSubquery
                    )
                    .from(ownedGame)
                    .join(ownedGame.game, game)
                    .where(ownedGame.game.id.in(pageIds))
                    .orderBy(new OrderSpecifier<>(
                            isAsc ? Order.ASC : Order.DESC,
                            ratingSubquery
                    ))
                    .fetch();
        } else {
            baseRows = queryFactory
                    .select(
                            ownedGame.game.id,
                            ownedGame.game.gameName,
                            ownedGame.game.headerImage,
                            ownedGame.playtime2weeks,
                            ownedGame.playtimeForever
                    )
                    .from(ownedGame)
                    .join(ownedGame.game, game)
                    .where(ownedGame.game.id.in(pageIds))
                    .orderBy(resolveOwnedGameOrder(pageable.getSort()))
                    .fetch();
        }

        // 4) genres 조회
        Map<Long, List<String>> genresMap = fetchGenresByGameIds(pageIds);

        // 5) rating 조회
        Map<Long, Float> ratingsMap = needsRating
                ? gameCacheService.getRatings(pageIds)
                : new HashMap<>();

        // 6) likeCount 조회
        Map<Long, Integer> likeCountMap = queryFactory
                .select(game.id, game.likeCount)
                .from(game)
                .where(game.id.in(pageIds))
                .fetch()
                .stream()
                .collect(Collectors.toMap(
                        row -> row.get(game.id),
                        row -> row.get(game.likeCount) != null ? row.get(game.likeCount) : 0
                ));

        // 7) DTO 리스트 생성
        List<OwnedGameListResponseDto> content = baseRows.stream()
                .map(row -> {
                    Long gameId = row.get(ownedGame.game.id);
                    Float rating = needsRating
                            ? ratingsMap.getOrDefault(gameId, 0.0f)
                            : 0.0f;

                    return OwnedGameListResponseDto.builder()
                            .gameId(gameId)
                            .gameName(row.get(ownedGame.game.gameName))
                            .rating(rating)
                            .likeCount(likeCountMap.getOrDefault(gameId, 0))
                            .playtime2weeks(row.get(ownedGame.playtime2weeks))
                            .playtimeForever(row.get(ownedGame.playtimeForever))
                            .headerImage(row.get(ownedGame.game.headerImage))
                            .genres(genresMap.getOrDefault(gameId, List.of()))
                            .build();
                })
                .toList();

        return new PageImpl<>(content, pageable, totalCount);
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
            NumberExpression<Float> ratingSubquery = avgRating();
            where.and(ratingSubquery.goe(req.getMinRating()));
        }

        return where;
    }

    private NumberExpression<Float> avgRating() {
        var avg = JPAExpressions
                .select(review.rating.avg())
                .from(review)
                .where(review.game.id.eq(game.id));

        return com.querydsl.core.types.dsl.Expressions.numberTemplate(
                Float.class,
                "cast(round(coalesce({0}, 0), 1) as float)",
                avg
        );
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
                        return new OrderSpecifier<>(order, avgRating());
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
            case "averageplaytimeforever":
                return game.averagePlaytimeForever;
            case "ownedplaytimeforever":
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

