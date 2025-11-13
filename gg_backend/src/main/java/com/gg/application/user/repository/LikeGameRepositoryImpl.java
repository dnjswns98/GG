package com.gg.application.user.repository;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.QGame;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.game.service.GameCacheService;
import com.gg.common.query.GameFilterPredicates;
import com.gg.application.user.entity.LikeGame;
import com.gg.application.user.entity.QLikeGame;
import com.gg.application.user.dto.response.LikeGameResponseDto;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;
import static com.gg.application.review.entity.QReview.review;
import static com.gg.application.user.entity.QLikeGame.likeGame;

@Repository
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LikeGameRepositoryImpl implements LikeGameRepositoryCustom {

    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;
    private final GameRepository gameRepository;
    @Lazy
    private final GameCacheService gameCacheService;

    @Override
    public List<LikeGameResponseDto> searchLikeGames(Integer userId, GameListRequestDto req, boolean applyFilter) {
        BooleanBuilder where = buildWhereClause(userId, req, applyFilter);

        // 게임 ID 목록 조회
        List<Long> gameIds = queryFactory
                .select(likeGame.game.id)
                .distinct()
                .from(likeGame)
                .join(likeGame.game, game)
                .where(where)
                .fetch();

        if (gameIds.isEmpty()) {
            return List.of();
        }

        // 기본 데이터 조회
        List<Tuple> baseRows = queryFactory
                .select(
                        likeGame.game.id,
                        likeGame.game.gameName,
                        likeGame.game.gameInitialPrice,
                        likeGame.game.gameDiscount,
                        likeGame.game.gameFinalPrice,
                        likeGame.game.headerImage,
                        game.likeCount
                )
                .from(likeGame)
                .join(likeGame.game, game)
                .where(likeGame.game.id.in(gameIds)
                        .and(likeGame.user.userId.eq(userId)))
                .fetch();

        // genres 조회
        Map<Long, List<String>> genresMap = fetchGenresByGameIds(gameIds);

        // rating 조회 (항상 조회)
        Map<Long, Float> ratingsMap = gameCacheService.getRatings(gameIds);

        // DTO 리스트 생성 (중복 제거)
        Map<Long, LikeGameResponseDto> dtoMap = new LinkedHashMap<>();
        for (Tuple row : baseRows) {
            Long gameId = row.get(likeGame.game.id);
            if (dtoMap.containsKey(gameId)) {
                continue; // 이미 추가된 게임은 건너뛰기
            }
            Float rating = ratingsMap.getOrDefault(gameId, 0.0f);
            Integer likeCount = row.get(game.likeCount);

            dtoMap.put(gameId, LikeGameResponseDto.builder()
                    .gameId(gameId)
                    .gameName(row.get(likeGame.game.gameName))
                    .gameInitialPrice(row.get(likeGame.game.gameInitialPrice))
                    .gameDiscount(row.get(likeGame.game.gameDiscount))
                    .gameFinalPrice(row.get(likeGame.game.gameFinalPrice))
                    .rating(rating != null ? rating : 0.0f)
                    .headerImage(row.get(likeGame.game.headerImage))
                    .likeCount(likeCount != null ? likeCount : 0)
                    .genres(genresMap.getOrDefault(gameId, List.of()))
                    .build());
        }
        return new ArrayList<>(dtoMap.values());
    }

    private BooleanBuilder buildWhereClause(Integer userId, GameListRequestDto req, boolean applyFilter) {
        BooleanBuilder where = new BooleanBuilder();

        // 사용자 위시 리스트 필터
        where.and(likeGame.user.userId.eq(userId));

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

        // OS 필터 (AND 조건: 여러 개 선택 시 모두 지원해야 함)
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

