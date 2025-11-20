package com.gg.application.game.repository;

import com.gg.application.akinator.dto.GameCriteria;
import com.gg.application.akinator.dto.UserPreferences;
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
import java.time.LocalDate;

import java.util.*;
import java.util.stream.Collectors;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;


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
        return game.avgRating.coalesce(0.0f);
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
                        game.avgRating.coalesce(0.0f).as("rating"),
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
        Sort sort = pageable.getSort();
        BooleanBuilder where = buildWhereClause(req, applyFilter);

        if (req.getMinRating() != null) {
            where.and(game.avgRating.goe(req.getMinRating()));
        }

        String filterHash = generateFilterHash(req, applyFilter);

        Long total = gameCacheService.getCachedCount(filterHash);

        if (total == null) {
            total = queryFactory
                    .select(game.id.count())
                    .from(game)
                    .where(where)
                    .fetchOne();

            if (total != null) {
                gameCacheService.setCachedCount(filterHash, total);
            }
        }

        long totalCount = total == null ? 0L : total;
        if (totalCount == 0L) {
            return Page.empty(pageable);
        }

        List<OrderSpecifier<?>> orderSpecifiers = new ArrayList<>();
        orderSpecifiers.addAll(Arrays.asList(resolveOrder(sort, true)));
        if (isRatingSort(sort)) {
            orderSpecifiers.add(new OrderSpecifier<>(Order.DESC, game.releaseDate));
            orderSpecifiers.add(new OrderSpecifier<>(Order.ASC, game.id));
        }

        OrderSpecifier<?>[] orderArray = orderSpecifiers.toArray(OrderSpecifier[]::new);

        List<Long> pageIds = queryFactory
                .select(game.id)
                .from(game)
                .where(where)
                .orderBy(orderArray)
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        if (pageIds.isEmpty()) {
            return Page.empty(pageable);
        }

        List<Tuple> baseRows = queryFactory
                .select(
                        game.id,
                        game.gameName,
                        game.gameInitialPrice,
                        game.gameDiscount,
                        game.gameFinalPrice,
                        game.headerImage,
                        game.avgRating
                )
                .from(game)
                .where(game.id.in(pageIds))
                .orderBy(orderArray)
                .fetch();

        Map<Long, Tuple> rowMap = baseRows.stream()
                .collect(Collectors.toMap(
                        row -> row.get(game.id),
                        row -> row
                ));

        List<Tuple> orderedRows = pageIds.stream()
                .map(rowMap::get)
                .filter(Objects::nonNull)
                .toList();

        Map<Long, List<String>> genresMap = fetchGenresByGameIds(pageIds);

        List<GameListResponseDto> content = orderedRows.stream()
                .map(row -> {
                    Long gameId = row.get(game.id);
                    Float rating = row.get(game.avgRating);

                    return GameListResponseDto.builder()
                            .gameId(gameId)
                            .gameName(row.get(game.gameName))
                            .gameInitialPrice(row.get(game.gameInitialPrice))
                            .gameDiscount(row.get(game.gameDiscount))
                            .gameFinalPrice(row.get(game.gameFinalPrice))
                            .rating(rating != null ? rating : 0.0f)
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

    private OrderSpecifier<?>[] resolveOrder(Sort sort, boolean includeRating) {
        if (sort == null || sort.isUnsorted()) {
            return new OrderSpecifier[] {
                    new OrderSpecifier<>(Order.DESC, game.releaseDate)
            };
        }

        return sort.stream()
                .map(o -> {
                    Order order = o.isAscending() ? Order.ASC : Order.DESC;
                    String key = o.getProperty();
                    // 🔽 rating 정렬은 리뷰 평균으로
                    if ("rating".equalsIgnoreCase(key)) {
                        if (!includeRating) {
                            return null;
                        }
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
            case "like":
            case "likecount": return game.likeCount;
            case "averageplaytimeforever": return game.averagePlaytimeForever;
            default: return null;
        }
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
     * @return 필터 조건의 해시값
     */
    private String generateFilterHash(GameListRequestDto req, boolean applyFilter) {
        try {
            StringBuilder sb = new StringBuilder();
            sb.append("filter:");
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
            log.error("필터 해시 생성 실패", e);
            // 실패 시 타임스탬프 기반 키 사용 (캐시 효과 없음)
            return "fallback_" + System.currentTimeMillis();
        }
    }

    @Override
    public Optional<GameCriteria> findBestGameByPreferences(List<String> selectedGenres, List<String> selectedTags, UserPreferences userPreferences) {
        // 필수 필터: 기본 조건 + 가격 + 장르/태그
        BooleanBuilder where = buildBasicWhereClause(userPreferences);
        
        // 장르/태그 필터 (OR 조건: 장르 또는 태그 중 하나라도 일치하면 포함)
        BooleanBuilder genreOrTagCondition = buildGenreOrTagCondition(selectedGenres, selectedTags);
        if (genreOrTagCondition.hasValue()) {
            where.and(genreOrTagCondition);
        }
        
        // 필수 필터로 먼저 조회
        List<Long> filteredGameIds = queryFactory.select(game.id)
                .from(game)
                .where(where)
                .fetch();
        
        if (filteredGameIds.isEmpty()) {
            return Optional.empty();
        }
        
        // 선택적 필터를 하나씩 적용하며 점진적으로 필터링
        filteredGameIds = applyOptionalFilters(filteredGameIds, where, userPreferences);

        if (filteredGameIds.isEmpty()) {
            return Optional.empty();
        }

        // 필터링 후 최신 출시 게임 1개 상세 조회
        List<Tuple> gameResults = queryFactory.select(
                        game.id,
                        game.gameName,
                        game.gameInitialPrice,
                        game.headerImage,
                        game.peakCcu,
                        game.releaseDate,
                        game.averagePlaytimeForever)
                .from(game)
                .where(game.id.in(filteredGameIds))
                .orderBy(game.releaseDate.desc())
                .limit(1)
                .fetch();

        if (gameResults.isEmpty()) {
            return Optional.empty();
        }

        Tuple gameResult = gameResults.getFirst();
        Long gameId = gameResult.get(game.id);
        if (gameId == null) {
            return Optional.empty();
        }

        // 장르 및 태그 매핑
        Map<Long, List<String>> genreMap = fetchGenresByGameIds(List.of(gameId));
        Map<Long, List<String>> tagMap = fetchTagsByGameIds(List.of(gameId));

        GameCriteria gameCriteria = GameCriteria.builder()
                .id(gameId)
                .gameName(gameResult.get(game.gameName))
                .gameInitialPrice(gameResult.get(game.gameInitialPrice))
                .headerImage(gameResult.get(game.headerImage))
                .peakCcu(gameResult.get(game.peakCcu))
                .releaseDate(gameResult.get(game.releaseDate))
                .averagePlaytimeForever(gameResult.get(game.averagePlaytimeForever))
                .genres(genreMap.getOrDefault(gameId, List.of()))
                .tags(tagMap.getOrDefault(gameId, List.of()))
                .build();

        return Optional.of(gameCriteria);
    }

    /**
     * 기본 필터 (필수): 기본 조건 + 가격만
     */
    private BooleanBuilder buildBasicWhereClause(UserPreferences userPreferences) {
        BooleanBuilder where = new BooleanBuilder();

        // 기본 필터 조건
        where.and(game.averagePlaytimeForever.gt(0).or(game.averagePlaytime2weeks.gt(0)))
                .and(game.positive.gt(0).or(game.negative.gt(0)))
                .and(game.peakCcu.gt(500));

        // 가격 필터 (필수)
        if (userPreferences != null && userPreferences.getGamePrice() != null) {
            where.and(game.gameFinalPrice.coalesce(0).loe(userPreferences.getGamePrice()));
        }

        return where;
    }

    /**
     * 장르/태그 필터 생성
     */
    private BooleanBuilder buildGenreOrTagCondition(List<String> selectedGenres, List<String> selectedTags) {
        BooleanBuilder genreOrTagCondition = new BooleanBuilder();
        
        // 장르 필터 (EXISTS 서브쿼리)
        if (selectedGenres != null && !selectedGenres.isEmpty()) {
            BooleanExpression genreExists = queryFactory
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(AttributeType.genre))
                                    .and(attribute.name.in(selectedGenres))
                    )
                    .exists();
            genreOrTagCondition.or(genreExists);
        }

        // 태그 필터 (EXISTS 서브쿼리)
        if (selectedTags != null && !selectedTags.isEmpty()) {
            BooleanExpression tagExists = queryFactory
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(AttributeType.tag))
                                    .and(attribute.name.in(selectedTags))
                    )
                    .exists();
            genreOrTagCondition.or(tagExists);
        }
        
        return genreOrTagCondition;
    }

    /**
     * 선택적 필터를 하나씩 적용하며 점진적으로 필터링
     * 각 필터 적용 후 결과가 없으면 해당 필터를 제거하고 다음 필터로 진행
     */
    private List<Long> applyOptionalFilters(List<Long> currentGameIds, BooleanBuilder baseWhere, UserPreferences userPreferences) {
        if (userPreferences == null || currentGameIds.isEmpty()) {
            return currentGameIds;
        }

        List<Long> filteredIds = new ArrayList<>(currentGameIds);
        BooleanBuilder appliedFilters = new BooleanBuilder();

        // 1. 멀티플레이어 필터 시도
        if (userPreferences.getMultiplayer() != null) {
            BooleanExpression multiplayerFilter;
            if (userPreferences.getMultiplayer() > 0) {
                multiplayerFilter = game.peakCcu.goe(1000);
            } else {
                multiplayerFilter = game.peakCcu.lt(1000).or(game.peakCcu.isNull());
            }
            
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(multiplayerFilter)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                appliedFilters.and(multiplayerFilter);
            }
        }

        // 2. 최근 출시작 필터 시도
        if (userPreferences.getRecentRelease() != null && userPreferences.getRecentRelease() > 0) {
            LocalDate oneYearAgo = LocalDate.now().minusYears(1);
            BooleanExpression recentReleaseFilter = game.releaseDate.goe(oneYearAgo);
            
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(recentReleaseFilter)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                appliedFilters.and(recentReleaseFilter);
            }
        }

        // 3. 난이도 필터 시도
        List<String> difficultyKeywords = getTagKeywordsForDifficulty(userPreferences);
        if (!difficultyKeywords.isEmpty()) {
            BooleanBuilder difficultyCondition = new BooleanBuilder();
            for (String keyword : difficultyKeywords) {
                BooleanExpression keywordExists = queryFactory
                        .selectOne()
                        .from(gameAttribute)
                        .join(gameAttribute.attribute, attribute)
                        .where(
                                gameAttribute.id.gameId.eq(game.id)
                                        .and(attribute.type.eq(AttributeType.tag))
                                        .and(attribute.name.toLowerCase().contains(keyword.toLowerCase()))
                        )
                        .exists();
                difficultyCondition.or(keywordExists);
            }
            
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(difficultyCondition)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                appliedFilters.and(difficultyCondition);
            }
        } else if (userPreferences.getDifficultyMedium() != null && userPreferences.getDifficultyMedium() > 0) {
            // 중간 난이도: 쉬움/어려움 태그가 없는 게임
            BooleanExpression hasEasyTag = queryFactory
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(AttributeType.tag))
                                    .and(attribute.name.toLowerCase().contains("casual"))
                    )
                    .exists();

            BooleanExpression hasHardTag = queryFactory
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.id.gameId.eq(game.id)
                                    .and(attribute.type.eq(AttributeType.tag))
                                    .and(attribute.name.toLowerCase().in("difficult", "unforgiving", "perma death"))
                    )
                    .exists();

            BooleanExpression mediumDifficultyFilter = hasEasyTag.not().and(hasHardTag.not());
            
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(mediumDifficultyFilter)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                appliedFilters.and(mediumDifficultyFilter);
            }
        }

        // 4. 플레이타임 필터 시도
        BooleanExpression playtimeFilter = null;
        if (userPreferences.getPlaytimeShort() != null && userPreferences.getPlaytimeShort() > 0) {
            playtimeFilter = game.averagePlaytimeForever.loe(10);
        } else if (userPreferences.getPlaytimeMedium() != null && userPreferences.getPlaytimeMedium() > 0) {
            playtimeFilter = game.averagePlaytimeForever.gt(10).and(game.averagePlaytimeForever.loe(50));
        } else if (userPreferences.getPlaytimeLong() != null && userPreferences.getPlaytimeLong() > 0) {
            playtimeFilter = game.averagePlaytimeForever.gt(50);
        }
        
        if (playtimeFilter != null) {
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(playtimeFilter)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                appliedFilters.and(playtimeFilter);
            }
        }

        // 5. 목표 필터 시도
        List<String> goalKeywords = getTagKeywordsForGoal(userPreferences);
        if (!goalKeywords.isEmpty()) {
            BooleanBuilder goalCondition = new BooleanBuilder();
            for (String keyword : goalKeywords) {
                BooleanExpression keywordExists = queryFactory
                        .selectOne()
                        .from(gameAttribute)
                        .join(gameAttribute.attribute, attribute)
                        .where(
                                gameAttribute.id.gameId.eq(game.id)
                                        .and(attribute.type.eq(AttributeType.tag))
                                        .and(attribute.name.toLowerCase().contains(keyword.toLowerCase()))
                        )
                        .exists();
                goalCondition.or(keywordExists);
            }
            
            List<Long> testIds = queryFactory.select(game.id)
                    .from(game)
                    .where(baseWhere.and(appliedFilters).and(goalCondition)
                            .and(game.id.in(filteredIds)))
                    .fetch();
            
            if (!testIds.isEmpty()) {
                filteredIds = testIds;
                // 마지막 필터이므로 appliedFilters에 추가할 필요 없음
            }
        }

        return filteredIds;
    }

    /**
     * 난이도 필터 위한 키워드
     */
    private List<String> getTagKeywordsForDifficulty(UserPreferences userPreferences) {
        if (userPreferences == null) {
            return List.of();
        }
        if (userPreferences.getDifficultyEasy() != null && userPreferences.getDifficultyEasy() > 0) {
            return List.of("casual");
        } else if (userPreferences.getDifficultyHard() != null && userPreferences.getDifficultyHard() > 0) {
            return List.of("difficult", "unforgiving", "perma death");
        }
        return List.of();
    }

    /**
     * 목표 필터 위한 키워드
     */
    private List<String> getTagKeywordsForGoal(UserPreferences userPreferences) {
        if (userPreferences == null) {
            return List.of();
        }
        List<String> keywords = new ArrayList<>();
        if (userPreferences.getGoalStory() != null && userPreferences.getGoalStory() > 0) {
            keywords.addAll(List.of("story", "narrative", "campaign"));
        }
        if (userPreferences.getGoalCompetition() != null && userPreferences.getGoalCompetition() > 0) {
            keywords.addAll(List.of("competitive", "pvp", "sports"));
        }
        if (userPreferences.getGoalBuilding() != null && userPreferences.getGoalBuilding() > 0) {
            keywords.addAll(List.of("building", "crafting", "sandbox"));
        }
        return keywords;
    }


    /**
     * 게임 ID 리스트로 태그 조회
     */
    private Map<Long, List<String>> fetchTagsByGameIds(List<Long> gameIds) {
        if (gameIds == null || gameIds.isEmpty()) {
            return Map.of();
        }

        List<Tuple> tagRows = queryFactory
            .select(gameAttribute.id.gameId, attribute.name)
            .from(gameAttribute)
            .join(gameAttribute.attribute, attribute)
            .where(
                gameAttribute.id.gameId.in(gameIds)
                    .and(attribute.type.eq(AttributeType.tag))
            )
            .fetch();

        return tagRows.stream()
            .collect(Collectors.groupingBy(
                row -> row.get(gameAttribute.id.gameId),
                Collectors.mapping(
                    row -> row.get(attribute.name),
                    Collectors.toList()
                )
            ));
    }

}
