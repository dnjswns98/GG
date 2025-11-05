package com.gg.application.review.repository;

import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import com.gg.application.review.entity.QReview;
import com.gg.application.review.entity.QReviewHelpful;
import com.gg.application.review.entity.Review;
import com.gg.common.query.GameFilterPredicates;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Repository
@RequiredArgsConstructor
public class ReviewRepositoryImpl implements ReviewRepositoryCustom {

    private final JPAQueryFactory queryFactory;
    private final ReviewHelpfulRepository reviewHelpfulRepository;
    private final GameFilterPredicates gameFilterPredicates;

    @Override
    public Page<ReviewListResponseDto> searchGameReviews(
            Long gameId,
            ReviewListRequestDto req,
            String sort,
            String order,
            Pageable pageable
    ) {
        String sortKey = (sort == null || sort.isBlank()) ? "helpful" : sort;

        // helpful 정렬은 전용 로직 태움 (count를 따로 집계해야해서 상관 서브쿼리 발생)
        if ("helpful".equalsIgnoreCase(sortKey)) {
            return fetchByHelpful(gameId, req, order, pageable);
        }

        // 그 외 정렬
        return fetchNormal(gameId, req, sortKey, order, pageable);
    }

    /**
     * rating / playtime / updatedAt 정렬용
     */
    private Page<ReviewListResponseDto> fetchNormal(
            Long gameId,
            ReviewListRequestDto req,
            String sort,
            String order,
            Pageable pageable
    ) {
        QReview r = QReview.review;
        BooleanBuilder where = buildWhere(r, gameId, req);

        boolean asc = "asc".equalsIgnoreCase(order);
        OrderSpecifier<?> primary = switch (sort) {
            case "rating"    -> asc ? r.rating.asc()    : r.rating.desc();
            case "playtime"  -> asc ? r.playtime.asc()  : r.playtime.desc();
            default          -> asc ? r.updatedAt.asc() : r.updatedAt.desc();
        };

        // 1) 리뷰 페이지 조회
        List<ReviewListResponseDto> rows = queryFactory
                .select(Projections.fields(
                        ReviewListResponseDto.class,
                        r.id.as("reviewId"),
                        r.user.userId.as("authorId"),
                        r.user.userName.as("authorName"),
                        r.game.id.as("gameId"),
                        r.content.as("content"),
                        r.rating.as("rating"),
                        r.playtime.as("playtime"),
                        r.updatedAt.as("createdAt")
                ))
                .from(r)
                .where(where)
                .orderBy(primary, r.updatedAt.desc(), r.id.desc())
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        // total
        Long total = queryFactory
                .select(r.id.count())
                .from(r)
                .where(where)
                .fetchOne();
        long totalElements = total == null ? 0L : total;

        // 리뷰가 없으면 바로 반환
        if (rows.isEmpty()) {
            return new PageImpl<>(rows, pageable, totalElements);
        }

        // 2) 페이지에 있는 리뷰들만 helpful group by
        List<Integer> reviewIds = rows.stream()
                .map(ReviewListResponseDto::getReviewId)
                .toList();

        var counts = reviewHelpfulRepository.countByReviewIdsGroupBy(reviewIds);
        Map<Integer, Long> countMap = counts.stream()
                .collect(Collectors.toMap(
                        ReviewHelpfulRepository.CountProjection::getReviewId,
                        ReviewHelpfulRepository.CountProjection::getCnt
                ));

        // 3) 병합
        List<ReviewListResponseDto> merged = rows.stream()
                .map(d -> ReviewListResponseDto.builder()
                        .reviewId(d.getReviewId())
                        .authorId(d.getAuthorId())
                        .authorName(d.getAuthorName())
                        .gameId(d.getGameId())
                        .content(d.getContent())
                        .rating(d.getRating())
                        .playtime(d.getPlaytime())
                        .helpfulCount(countMap.getOrDefault(d.getReviewId(), 0L))
                        .createdAt(d.getCreatedAt())
                        .build()
                )
                .toList();

        return new PageImpl<>(merged, pageable, totalElements);
    }

    /**
     * helpful desc/asc 정렬용 쿼리
     * 1) review + review_helpfuls group by 해서 id와 count를 페이지로 가져오고
     * 2) 그 id들로 실제 리뷰 정보를 다시 조회해서
     * 3) 순서를 원래대로 맞춰서 반환
     */
    private Page<ReviewListResponseDto> fetchByHelpful(
            Long gameId,
            ReviewListRequestDto req,
            String order,
            Pageable pageable
    ) {
        QReview r = QReview.review;
        QReviewHelpful rh = QReviewHelpful.reviewHelpful;

        BooleanBuilder where = buildWhere(r, gameId, req);
        boolean asc = "asc".equalsIgnoreCase(order);

        // 1) helpful 기준으로 review id와 count를 페이지 단위로 가져오기
        List<Tuple> idTuples = queryFactory
                .select(r.id, rh.id.count())
                .from(r)
                .leftJoin(rh).on(rh.review.id.eq(r.id))
                .where(where)
                .groupBy(r.id)
                .orderBy(
                        asc ? rh.id.count().asc() : rh.id.count().desc(),
                        r.updatedAt.desc(),
                        r.id.desc()
                )
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        if (idTuples.isEmpty()) {
            // total도 같이 반환
            Long total = queryFactory
                    .select(r.id.count())
                    .from(r)
                    .where(where)
                    .fetchOne();
            return new PageImpl<>(List.of(), pageable, total == null ? 0L : total);
        }

        // id와 helpfulCount를 분리
        List<Integer> reviewIdsInOrder = idTuples.stream()
                .map(t -> t.get(r.id))
                .toList();

        Map<Integer, Long> helpfulCountMap = idTuples.stream()
                .collect(Collectors.toMap(
                        t -> t.get(r.id),
                        t -> t.get(rh.id.count())
                ));

        // 2) 위에서 구한 id들로 실제 리뷰 정보 조회
        List<ReviewListResponseDto> rows = queryFactory
                .select(Projections.fields(
                        ReviewListResponseDto.class,
                        r.id.as("reviewId"),
                        r.user.userId.as("authorId"),
                        r.user.userName.as("authorName"),
                        r.game.id.as("gameId"),
                        r.content.as("content"),
                        r.rating.as("rating"),
                        r.playtime.as("playtime"),
                        r.updatedAt.as("createdAt")
                ))
                .from(r)
                .where(r.id.in(reviewIdsInOrder))
                .fetch();

        // in(...)으로 가져온 건 순서가 보장 안 되니까 다시 맞춰주기
        Map<Integer, ReviewListResponseDto> dtoMap = rows.stream()
                .collect(Collectors.toMap(ReviewListResponseDto::getReviewId, d -> d));

        List<ReviewListResponseDto> finalRows = reviewIdsInOrder.stream()
                .map(id -> {
                    ReviewListResponseDto d = dtoMap.get(id);
                    return ReviewListResponseDto.builder()
                            .reviewId(d.getReviewId())
                            .authorId(d.getAuthorId())
                            .authorName(d.getAuthorName())
                            .gameId(d.getGameId())
                            .content(d.getContent())
                            .rating(d.getRating())
                            .playtime(d.getPlaytime())
                            .createdAt(d.getCreatedAt())
                            .helpfulCount(helpfulCountMap.getOrDefault(id, 0L))
                            .build();
                })
                .toList();

        // 3) total은 전체 리뷰 수로
        Long total = queryFactory
                .select(r.id.count())
                .from(r)
                .where(where)
                .fetchOne();

        return new PageImpl<>(finalRows, pageable, total == null ? 0L : total);
    }

    private BooleanBuilder buildWhere(QReview r, Long gameId, ReviewListRequestDto req) {
        BooleanBuilder where = new BooleanBuilder()
                .and(r.game.id.eq(gameId));
        if (req == null) return where;

        if (req.getMinRating() != null) {
            where.and(r.rating.goe(req.getMinRating()));
        }
        if (req.getMinPlaytime() != null) {
            where.and(r.playtime.goe(req.getMinPlaytime()));
        }

        LocalDate start = req.getStart();
        LocalDate end = req.getEnd();
        if (start != null) {
            where.and(r.updatedAt.goe(start.atStartOfDay()));
        }
        if (end != null) {
            where.and(r.updatedAt.loe(end.atTime(23, 59, 59)));
        }

        return where;
    }

    @Override
    public Page<Review> findMyReviewsFiltered(Integer userId, Pageable pageable, boolean applyFilter) {
        QReview r = QReview.review;

        var where = new BooleanBuilder()
                .and(r.user.userId.eq(userId))
                .and(gameFilterPredicates.excludeGamesHavingAllThreeTagsOn(r.game.id, applyFilter));

        List<Review> rows = queryFactory
                .selectFrom(r)
                .where(where)
                .orderBy(r.createdAt.desc(), r.id.desc())
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        Long total = queryFactory.select(r.id.count()).from(r).where(where).fetchOne();
        return new PageImpl<>(rows, pageable, total == null ? 0L : total);
    }

    @Override
    public Optional<Review> findMyReviewFiltered(Integer userId, Long gameId, boolean applyFilter) {
        QReview r = QReview.review;

        Review row = queryFactory
                .selectFrom(r)
                .where(
                        r.user.userId.eq(userId),
                        r.game.id.eq(gameId),
                        gameFilterPredicates.excludeGamesHavingAllThreeTagsOn(r.game.id, applyFilter)
                )
                .fetchOne();
        return Optional.ofNullable(row);
    }
}
