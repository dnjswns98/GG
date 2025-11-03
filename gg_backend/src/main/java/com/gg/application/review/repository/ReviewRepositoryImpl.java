package com.gg.application.review.repository;

import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import com.gg.application.review.entity.QReview;
import com.gg.application.review.entity.QReviewHelpful;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.core.types.Expression;
import com.querydsl.core.types.ExpressionUtils;
import com.querydsl.core.types.OrderSpecifier;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.*;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.JPQLQuery;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class ReviewRepositoryImpl implements ReviewRepositoryCustom {

    // JPAQueryFactory는 QueryDSL에서 JPQL을 타입 세이프하게 작성하기 위한 핵심 컴포넌트
    private final JPAQueryFactory queryFactory;

    @Override
    public Page<ReviewListResponseDto> searchGameReviews(
            Long gameId,
            ReviewListRequestDto req,
            String sort,
            String order,
            Pageable pageable
    ) {
        QReview r = QReview.review;

        // 1) 필터 (해당 game만)
        BooleanBuilder where = new BooleanBuilder().and(r.game.id.eq(gameId));
        if (req != null) {
            if (req.getMinRating() != null) where.and(r.rating.goe(req.getMinRating()));
            if (req.getMinPlaytime() != null) where.and(r.playtime.goe(req.getMinPlaytime()));
        }

        // 2) 기준 날짜: updatedAt 있으면 updatedAt, 없으면 createdAt
        DateTimeExpression<LocalDateTime> effectiveCreatedAt =
                new CaseBuilder()
                        .when(r.updatedAt.isNotNull()).then(r.updatedAt)
                        .otherwise(r.createdAt);

        // 기간 필터
        if (req != null) {
            LocalDate start = req.getStart();
            LocalDate end = req.getEnd();
            if (start != null) where.and(effectiveCreatedAt.goe(start.atStartOfDay()));
            if (end   != null) where.and(effectiveCreatedAt.loe(end.atTime(23, 59, 59)));
        }

        // 3) helpfulCount = 각 리뷰에 대한 review_helpfuls 카운트(상관 서브쿼리)
        QReviewHelpful rh = QReviewHelpful.reviewHelpful;
        JPQLQuery<Long> helpfulCountSub = JPAExpressions
                .select(rh.id.count())
                .from(rh)
                .where(rh.review.id.eq(r.id));

        NumberExpression<Long> helpfulCountExpr =
                Expressions.numberTemplate(Long.class, "({0})", helpfulCountSub);

        // 4) 정렬 (기본 helpful desc)
        boolean asc = "asc".equalsIgnoreCase(order);
        String sortKey = (sort == null || sort.isBlank()) ? "helpful" : sort;

        OrderSpecifier<?> primary = switch (sortKey) {
            case "rating"    -> asc ? r.rating.asc()           : r.rating.desc();
            case "playtime"  -> asc ? r.playtime.asc()         : r.playtime.desc();
            case "createdAt" -> asc ? effectiveCreatedAt.asc() : effectiveCreatedAt.desc();
            default          -> asc ? helpfulCountExpr.asc()   : helpfulCountExpr.desc();
        };

        Expression<Boolean> myHelpfulNull =
                ExpressionUtils.as(Expressions.booleanTemplate("null"), "myHelpful");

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
                        ExpressionUtils.as(helpfulCountSub, "helpfulCount"),
                        effectiveCreatedAt.as("createdAt"),
                        myHelpfulNull
                ))
                .from(r)
                .where(where)
                .orderBy(primary, r.updatedAt.desc(), r.id.desc())
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        long total = queryFactory.select(r.id.count()).from(r).where(where).fetchOne();

        return new PageImpl<>(rows, pageable, total);
    }
}
