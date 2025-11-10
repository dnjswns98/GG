package com.gg.application.game.repository;

import com.gg.application.akinator.dto.GameCriteria;
import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.service.GameCacheService;
import com.gg.common.query.GameFilterPredicates;
import com.querydsl.core.BooleanBuilder;
import org.springframework.context.annotation.Lazy;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Order;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.ComparableExpressionBase;
import com.querydsl.core.types.dsl.Expressions;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;

import java.util.*;
import java.util.stream.Collectors;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;
import static com.gg.application.review.entity.QReview.review;


@Repository
@Transactional(readOnly=true)
public class GameRepositoryImpl implements GameRepositoryCustom {

    private static final Logger log = LoggerFactory.getLogger(GameRepositoryImpl.class);

    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;
    @Lazy
    private final GameCacheService gameCacheService;

    public GameRepositoryImpl(
            JPAQueryFactory queryFactory,
            GameFilterPredicates gameFilterPredicates,
            @Lazy GameCacheService gameCacheService
    ) {
        this.queryFactory = queryFactory;
        this.gameFilterPredicates = gameFilterPredicates;
        this.gameCacheService = gameCacheService;
    }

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
                        // rating은 캐시에서 조회하므로 서브쿼리 제거
                        Expressions.numberTemplate(Float.class, "0.0").as("rating"),
                        game.likeCount.as("likeCount"),
                        game.headerImage.as("headerImage")
                ))
                .from(game)
                .where(game.id.eq(gameId))
                .fetchOne();

        // rating은 GameService에서 캐시에서 조회하여 설정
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
        BooleanBuilder where = buildWhereClause(req, applyFilter);

        // rating이 필요한지 확인 (WHERE 조건에 사용되거나 정렬에 사용되는 경우)
        boolean needsRating = req.getMinRating() != null || isRatingSort(pageable.getSort());

        // 필터 조건 기반 캐시 키 생성 (정렬은 count에 영향 없으므로 제외)
        String filterHash = generateFilterHash(req, applyFilter, needsRating);

        // 1) total count - 캐시에서 먼저 확인
        Long total = gameCacheService.getCachedCount(filterHash);

        if (total == null) {
            // 캐시에 없으면 계산
            if (needsRating && req.getMinRating() != null) {
                // minRating 필터가 있는 경우: DB에서 rating 서브쿼리로 필터링
                BooleanBuilder countWhere = new BooleanBuilder(where);
                // rating 서브쿼리를 사용하여 minRating 이상인 게임만 카운트
                NumberExpression<Float> ratingSubquery = avgRating();
                countWhere.and(ratingSubquery.goe(req.getMinRating()));
                
                total = queryFactory
                        .select(game.id.count())
                        .from(game)
                        .where(countWhere)
                        .fetchOne();
            } else {
                total = queryFactory
                        .select(game.id.count())
                        .from(game)
                        .where(where)
                        .fetchOne();
            }

            // 계산한 count를 캐시에 저장
            if (total != null) {
                gameCacheService.setCachedCount(filterHash, total);
            }
        }

        long totalCount = (total == null ? 0L : total);
        if (totalCount == 0) {
            return Page.empty(pageable);
        }

        // 2) 페이지 대상 id 목록
        // rating 정렬/필터인 경우 DB에서 rating 서브쿼리로 처리
        List<Long> pageIds;
        if (needsRating) {
            // rating 정렬 또는 minRating 필터가 있는 경우: DB에서 rating 서브쿼리로 처리
            BooleanBuilder pageWhere = new BooleanBuilder(where);
            
            // minRating 필터가 있으면 WHERE 조건에 추가
            if (req.getMinRating() != null) {
                NumberExpression<Float> ratingSubquery = avgRating();
                pageWhere.and(ratingSubquery.goe(req.getMinRating()));
            }
            
            // rating 정렬인 경우 서브쿼리로 정렬
            if (isRatingSort(pageable.getSort())) {
                NumberExpression<Float> ratingSubquery = avgRating();
                Sort.Order ratingOrder = pageable.getSort().getOrderFor("rating");
                boolean isAsc = ratingOrder != null && ratingOrder.isAscending();
                
                pageIds = queryFactory
                        .select(game.id)
                        .from(game)
                        .where(pageWhere)
                        .orderBy(new OrderSpecifier<>(
                                isAsc ? Order.ASC : Order.DESC,
                                ratingSubquery
                        ))
                        .offset(pageable.getOffset())
                        .limit(pageable.getPageSize())
                        .fetch();
            } else {
                // rating 필터만 있고 정렬은 아닌 경우: 기존 정렬 사용
                pageIds = queryFactory
                        .select(game.id)
                        .from(game)
                        .where(pageWhere)
                        .orderBy(resolveOrder(pageable.getSort()))
                        .offset(pageable.getOffset())
                        .limit(pageable.getPageSize())
                        .fetch();
            }
        } else {
            // rating 정렬/필터가 아닌 경우: 기존 방식 사용
            pageIds = queryFactory
                    .select(game.id)
                    .from(game)
                    .where(where)
                    .orderBy(resolveOrder(pageable.getSort()))
                    .offset(pageable.getOffset())
                    .limit(pageable.getPageSize())
                    .fetch();
        }

        if (pageIds.isEmpty()) {
            return Page.empty(pageable);
        }

        // 3) 게임 기본 정보 조회 (rating은 캐시에서 조회)
        // rating 정렬인 경우 이미 정렬된 pageIds를 사용하므로 orderBy는 pageIds 순서 유지
        List<Tuple> baseRows;
        if (needsRating && isRatingSort(pageable.getSort())) {
            // rating 정렬인 경우: pageIds 순서 유지 (이미 정렬됨)
            baseRows = queryFactory
                    .select(
                            game.id,
                            game.gameName,
                            game.gameInitialPrice,
                            game.gameDiscount,
                            game.gameFinalPrice,
                            game.headerImage
                    )
                    .from(game)
                    .where(game.id.in(pageIds))
                    .fetch();
            
            // pageIds 순서대로 정렬
            Map<Long, Tuple> rowMap = baseRows.stream()
                    .collect(Collectors.toMap(
                            row -> row.get(game.id),
                            row -> row
                    ));
            baseRows = pageIds.stream()
                    .map(rowMap::get)
                    .filter(Objects::nonNull)
                    .toList();
        } else {
            // rating 정렬이 아닌 경우: 기존 정렬 사용
            baseRows = queryFactory
                    .select(
                            game.id,
                            game.gameName,
                            game.gameInitialPrice,
                            game.gameDiscount,
                            game.gameFinalPrice,
                            game.headerImage
                    )
                    .from(game)
                    .where(game.id.in(pageIds))
                    .orderBy(resolveOrder(pageable.getSort()))
                    .fetch();
        }

        // 4) genres 조회 - IN 절로 한 번에 조회 (최적화)
        Map<Long, List<String>> genresMap = fetchGenresByGameIds(pageIds);

        // 5) rating 조회 - 캐시에서 일괄 조회
        Map<Long, Float> ratingsMap = needsRating 
                ? gameCacheService.getRatings(pageIds)
                : new HashMap<>();

        // 6) DTO 리스트 생성
        List<GameListResponseDto> content = baseRows.stream()
                .map(row -> {
                    Long gameId = row.get(game.id);
                    Float rating = needsRating 
                            ? ratingsMap.getOrDefault(gameId, 0.0f)
                            : 0.0f;

                    return GameListResponseDto.builder()
                            .gameId(gameId)
                            .gameName(row.get(game.gameName))
                            .gameInitialPrice(row.get(game.gameInitialPrice))
                            .gameDiscount(row.get(game.gameDiscount))
                            .gameFinalPrice(row.get(game.gameFinalPrice))
                            .rating(rating)
                            .headerImage(row.get(game.headerImage))
                            .genres(genresMap.getOrDefault(gameId, List.of()))
                            .build();
                })
                .toList();

        return new PageImpl<>(content, pageable, totalCount);
    }

    private BooleanBuilder buildWhereClause(GameListRequestDto req, boolean applyFilter) {
        BooleanBuilder where = new BooleanBuilder();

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
        // minRating은 나중에 처리 (HAVING 절 필요)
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
                    case "mac"     -> os.and(game.isMac.isTrue());
                    case "linux"   -> os.and(game.isLinux.isTrue());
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

        return where;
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

    private boolean isRatingSort(Sort sort) {
        if (sort == null || sort.isUnsorted()) {
            return false;
        }
        return sort.stream()
                .anyMatch(o -> "rating".equalsIgnoreCase(o.getProperty()));
    }

    private BooleanExpression existsAttributeIn(AttributeType type, List<Integer> attributeIds) {
        if (attributeIds == null || attributeIds.isEmpty()) return null;

        // 여러 개 선택 시 AND 조건: 각 속성에 대해 개별 EXISTS 조건을 만들고 모두 AND로 연결
        if (attributeIds.size() == 1) {
            // 단일 항목인 경우 기존 로직 사용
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
            // 여러 항목인 경우: 각각에 대해 EXISTS 조건을 만들고 모두 AND로 연결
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

    private BooleanExpression existsLanguageIn(List<String> languageNames) {
        if (languageNames == null || languageNames.isEmpty()) return null;

        // 여러 개 선택 시 AND 조건: 각 언어에 대해 개별 EXISTS 조건을 만들고 모두 AND로 연결
        if (languageNames.size() == 1) {
            // 단일 항목인 경우 기존 로직 사용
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
            // 여러 항목인 경우: 각각에 대해 EXISTS 조건을 만들고 모두 AND로 연결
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

    /**
     * 필터 조건을 기반으로 캐시 키용 해시를 생성합니다.
     *
     * @param req 필터 요청 DTO
     * @param applyFilter 태그 필터 적용 여부
     * @param needsRating rating 필요 여부
     * @return 필터 조건의 해시값
     */
    private String generateFilterHash(GameListRequestDto req, boolean applyFilter, boolean needsRating) {
        try {
            StringBuilder sb = new StringBuilder();
            sb.append("filter:");
            sb.append("applyFilter=").append(applyFilter).append(";");
            sb.append("needsRating=").append(needsRating).append(";");
            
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
            log.error("필터 해시 생성 실패", e);
            // 실패 시 타임스탬프 기반 키 사용 (캐시 효과 없음)
            return "fallback_" + System.currentTimeMillis();
        }
    }


    @Override
    public List<GameCriteria> findGamesWithAttributes(List<Long> gameIds) {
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
        List<GameCriteria> result = new ArrayList<>();
        for (Tuple tuple : gameResults) {
            Long gameId = tuple.get(game.id);
            if (gameId == null) continue;

            GameCriteria gameCriteria = GameCriteria.builder()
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
            result.add(gameCriteria);
        }
        return result;
    }
}
