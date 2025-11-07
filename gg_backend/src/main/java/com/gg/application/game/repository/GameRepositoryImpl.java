package com.gg.application.game.repository;

import com.gg.application.akinator.dto.GameAttributes;
import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.common.query.GameFilterPredicates;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Order;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.ComparableExpressionBase;
import com.querydsl.core.types.dsl.Expressions;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQuery;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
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


@Repository
@Transactional(readOnly=true)
@RequiredArgsConstructor
public class GameRepositoryImpl implements GameRepositoryCustom {

    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;

    @Override
    public NumberExpression<Float> avgRating() {
        var avg = JPAExpressions
                .select(review.rating.avg())
                .from(review)
                .where(review.game.id.eq(game.id));

        return Expressions.numberTemplate(
                Float.class,
                "cast(round(coalesce({0}, 0), 1) as float)",
                avg
        );
    }

    @Override
    public Set<Long> findAllowedAppIdsExcludingThreeTags(Set<Long> appIds, boolean applyFilter) {
        if (appIds == null || appIds.isEmpty()) return Set.of();

        return queryFactory
                .select(game.id)
                .from(game)
                .where(
                        game.id.in(appIds)
                                .and(gameFilterPredicates.excludeGamesHavingAllThreeTags(applyFilter)) // applyFilter=false면 null → 무시됨
                )
                .fetch()
                .stream()
                .collect(Collectors.toSet());
    }

    @Override
    public Optional<GameDetailResponseDto> findGameBase(long gameId) {
        GameDetailResponseDto dto = queryFactory
                .select(Projections.fields(GameDetailResponseDto.class,
                        game.id.as("gameId"),
                        game.gameName.as("gameName"),
                        game.releaseDate.as("releaseDate"),
                        game.gameInitialPrice.as("gameInitialPrice"),
                        game.gameDiscount.as("gameDiscount"),
                        game.gameFinalPrice.as("gameFinalPrice"),
                        game.gameDescription.as("gameDescription"),
                        game.positive.as("positive"),
                        game.negative.as("negative"),
                        game.isWindow.as("isWindow"),
                        game.isMac.as("isMac"),
                        game.isLinux.as("isLinux"),
                        game.averagePlaytime2weeks.as("averagePlaytime2weeks"),
                        game.averagePlaytimeForever.as("averagePlaytimeForever"),
                        game.peakCcu.as("peakCcu"),
                        avgRating().as("rating"),
                        game.likeCount.as("likeCount"),
                        game.headerImage.as("headerImage")
                ))
                .from(game)
                .where(game.id.eq(gameId))
                .fetchOne();

        return Optional.ofNullable(dto);
    }

    @Override
    public List<Tuple> findAttributes(long gameId) {
        return queryFactory
                .select(attribute.type, attribute.name)
                .from(gameAttribute)
                .join(gameAttribute.attribute, attribute)
                .where(gameAttribute.id.gameId.eq(gameId))
                .fetch();
    }

    @Override
    public Page<GameListResponseDto> searchGame(GameListRequestDto req, Pageable pageable, boolean applyFilter) {

        BooleanBuilder where = new BooleanBuilder();

        where.and(gameFilterPredicates.excludeGamesHavingAllThreeTags(applyFilter));

        // 1) 기본 where 구성
        if (req.getQ() != null && !req.getQ().isBlank()) {
            where.and(game.gameName.containsIgnoreCase(req.getQ()));
        }
        if (req.getMinPrice() != null) {
            where.and(game.gameFinalPrice.goe(req.getMinPrice()));
        }
        if (req.getMaxPrice() != null) {
            where.and(game.gameFinalPrice.loe(req.getMaxPrice()));
        }
        if (req.getMinRating() != null) {
            where.and(avgRating().goe(req.getMinRating()));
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

        // 2) 속성 필터(OR 매칭) — 서로 다른 축(genres/tags/categories)은 AND 결합
        if (req.getGenres() != null && !req.getGenres().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.genre, req.getGenres()));
        }
        if (req.getTags() != null && !req.getTags().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.tag, req.getTags()));
        }
        if (req.getCategories() != null && !req.getCategories().isEmpty()) {
            where.and(existsAttributeIn(AttributeType.category, req.getCategories()));
        }

        // 3) total count
        Long total = queryFactory
                .select(game.id.count())
                .from(game)
                .where(where)
                .fetchOne();

        long totalCount = (total == null ? 0L : total);
        if (totalCount == 0) {
            return Page.empty(pageable);
        }

        // 4) 페이지 대상 id 목록
        List<Long> pageIds = queryFactory
                .select(game.id)
                .from(game)
                .where(where)
                .orderBy(resolveOrder(pageable.getSort()))
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        if (pageIds.isEmpty()) {
            return Page.empty(pageable);
        }

        var avgRating = avgRating().as("computedRating");

        List<Tuple> rows = queryFactory
                .select(
                        game.id,
                        game.gameName,
                        game.gameInitialPrice,
                        game.gameDiscount,
                        game.gameFinalPrice,
                        avgRating,
                        game.headerImage,
                        attribute.name
                )
                .from(game)
                .leftJoin(gameAttribute).on(gameAttribute.id.gameId.eq(game.id))
                .leftJoin(gameAttribute.attribute, attribute)
                .on(attribute.type.eq(AttributeType.genre))
                .where(where.and(game.id.in(pageIds)))
                .orderBy(resolveOrder(pageable.getSort()))
                .fetch();

// id 기준으로 그룹핑
        Map<Long, List<Tuple>> grouped = rows.stream()
                .collect(Collectors.groupingBy(r -> r.get(game.id), LinkedHashMap::new, Collectors.toList()));

// DTO 리스트 생성
        List<GameListResponseDto> content = pageIds.stream()
                .map(id -> {
                    List<Tuple> tuples = grouped.getOrDefault(id, List.of());
                    if (tuples.isEmpty()) {
                        return null;
                    }
                    Tuple base = tuples.get(0);
                    List<String> genres = tuples.stream()
                            .map(t -> t.get(attribute.name))
                            .filter(Objects::nonNull)
                            .toList();

                    return GameListResponseDto.builder()
                            .gameId(base.get(game.id))
                            .gameName(base.get(game.gameName))
                            .gameInitialPrice(base.get(game.gameInitialPrice))
                            .gameDiscount(base.get(game.gameDiscount))
                            .gameFinalPrice(base.get(game.gameFinalPrice))
                            .rating(Optional.ofNullable(base.get(avgRating)).orElse(0.0f))
                            .headerImage(base.get(game.headerImage))
                            .genres(genres)
                            .build();
                })
                .filter(Objects::nonNull)
                .toList();

        return new PageImpl<>(content, pageable, totalCount);

    }

    private BooleanExpression existsAttributeIn(AttributeType type, List<Integer> attributeIds) {
        if (attributeIds == null || attributeIds.isEmpty()) return null;

        return JPAExpressions
                .selectOne()
                .from(gameAttribute)
                .join(gameAttribute.attribute, attribute)
                .where(
                        gameAttribute.id.gameId.eq(game.id)
                                .and(attribute.type.eq(type))
                                .and(attribute.id.in(attributeIds))
                )
                .exists();
    }

    private BooleanExpression existsAttributeNamesIn(AttributeType type, List<String> attributeNames) {
        if (attributeNames == null || attributeNames.isEmpty()) return null;

        return JPAExpressions
                .selectOne()
                .from(gameAttribute)
                .join(gameAttribute.attribute, attribute)
                .where(
                        gameAttribute.id.gameId.eq(game.id)
                                .and(attribute.type.eq(type))
                                .and(attribute.name.in(attributeNames))
                )
                .exists();
    }

    private OrderSpecifier<?>[] resolveOrder(Sort sort) {
        if (sort == null || sort.isUnsorted()) {
            return new OrderSpecifier[] {
                    new OrderSpecifier<>(Order.DESC, game.averagePlaytime2weeks)
            };
        }

        return sort.stream()
                .map(o -> {
                    Order order = o.isAscending() ? Order.ASC : Order.DESC;
                    String key = o.getProperty();
                    // 🔽 rating 정렬은 리뷰 평균으로
                    if ("rating".equalsIgnoreCase(key)) {
                        return new OrderSpecifier<>(order, avgRating());
                    }
                    ComparableExpressionBase<?> expr = toExpr(key);
                    if (expr == null) return null;
                    return new OrderSpecifier<>(order, expr);
                })
                .filter(Objects::nonNull)
                .toArray(OrderSpecifier[]::new);
    }

    private ComparableExpressionBase<?> toExpr(String key) {
        if (key == null) return null;
        switch (key.toLowerCase()) {
            case "price":
            case "gamefinalprice": return game.gameFinalPrice.coalesce(0);
            case "releasedate": return game.releaseDate;
            case "discount": return game.gameDiscount;
            case "like":
            case "likecount": return game.likeCount;
            case "averageplaytime2weeks": return game.averagePlaytime2weeks;
            case "averageplaytimeforever": return game.averagePlaytimeForever;
            default: return null;
        }
    }

    @Override
    public List<Long> findGameIdsByGenresAndTags(List<String> genres, List<String> tags) {
        return queryFactory
                .select(game.id)
                .from(game)
                .where(existsAttributeNamesIn(AttributeType.genre, genres))
                .where((existsAttributeNamesIn(AttributeType.tag, tags)))
                .distinct()
                .fetch();
    }

    @Override
    public List<GameAttributes> findGamesWithAttributes(List<Long> gameIds) {
        // 1. Game 필드만 선택해서 조회
        List<Tuple> gameResults = queryFactory
                .select(
                        game.id,
                        game.gameName,
                        game.gameInitialPrice,
                        game.headerImage,
                        game.isWindow,
                        game.isMac,
                        game.isLinux,
                        game.peakCcu,
                        game.releaseDate,
                        game.averagePlaytimeForever
                )
                .from(game)
                .where(game.id.in(gameIds))
                .fetch();

        if (gameResults.isEmpty()) {
            return List.of();
        }

        // 2. 속성(장르/태그)만 별도로 조회
        List<Tuple> attributeResults = queryFactory
                .select(
                        gameAttribute.id.gameId,
                        attribute.type,
                        attribute.name
                )
                .from(gameAttribute)
                .innerJoin(gameAttribute.attribute, attribute)
                .where(gameAttribute.id.gameId.in(gameIds).and(attribute.type.in(AttributeType.genre, AttributeType.tag)))
                .fetch();

        // 3. 속성을 게임별로 그룹화
        Map<Long, List<String>> genreMap = new HashMap<>();
        Map<Long, List<String>> tagMap = new HashMap<>();

        for (Tuple tuple : attributeResults) {
            Long gameId = tuple.get(gameAttribute.id.gameId);
            AttributeType type = tuple.get(attribute.type);
            String name = tuple.get(attribute.name);

            if (gameId == null || type == null || name == null) continue;

            if (type == AttributeType.genre) {
                genreMap.computeIfAbsent(gameId, k -> new ArrayList<>()).add(name);
            } else if (type == AttributeType.tag) {
                tagMap.computeIfAbsent(gameId, k -> new ArrayList<>()).add(name);
            }
        }

        // 4. Game 필드와 속성을 조립
        List<GameAttributes> result = new ArrayList<>();
        for (Tuple tuple : gameResults) {
            Long gameId = tuple.get(game.id);
            if (gameId == null) continue;

            GameAttributes gameAttributes = GameAttributes.builder()
                    .id(gameId)
                    .gameName(tuple.get(game.gameName))
                    .gameInitialPrice(tuple.get(game.gameInitialPrice))
                    .headerImage(tuple.get(game.headerImage))
                    .isWindow(tuple.get(game.isWindow))
                    .isMac(tuple.get(game.isMac))
                    .isLinux(tuple.get(game.isLinux))
                    .peakCcu(tuple.get(game.peakCcu))
                    .releaseDate(tuple.get(game.releaseDate))
                    .averagePlaytimeForever(tuple.get(game.averagePlaytimeForever))
                    .genres(genreMap.getOrDefault(gameId, List.of()))
                    .tags(tagMap.getOrDefault(gameId, List.of()))
                    .build();
            result.add(gameAttributes);
        }
        return result;
    }
}

