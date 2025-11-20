package com.gg.application.review.repository;

import com.gg.application.review.entity.QReview;
import com.gg.application.review.entity.QReviewHelpful;
import com.gg.application.review.entity.ReviewHelpful;
import com.gg.common.query.GameFilterPredicates;
import com.querydsl.core.BooleanBuilder;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
@RequiredArgsConstructor
public class ReviewHelpfulRepositoryImpl implements ReviewHelpfulRepositoryCustom {

    private final JPAQueryFactory queryFactory;
    private final GameFilterPredicates gameFilterPredicates;

    @Override
    public Page<ReviewHelpful> findMyHelpfulReviewsFiltered(Integer userId, Pageable pageable, boolean applyFilter) {
        QReviewHelpful rh = QReviewHelpful.reviewHelpful;
        QReview r = QReview.review;

        // where: 내가 누른 helpful + 금지 게임 제외
        BooleanBuilder where = new BooleanBuilder()
                .and(rh.user.userId.eq(userId))
                .and(gameFilterPredicates.excludeGamesHavingAllThreeTagsOn(rh.review.game.id, applyFilter));

        // 정렬 기본: id desc (기존과 동일)
        Sort sort = pageable.getSort().isUnsorted()
                ? Sort.by(Sort.Direction.DESC, "id")
                : pageable.getSort();

        // 페이지 데이터
        List<ReviewHelpful> rows = queryFactory
                .selectFrom(rh)
                .join(rh.review, r).fetchJoin()      // 리뷰 즉시 로딩
                .where(where)
                .orderBy(sort.stream().map(order -> {
                    boolean asc = order.isAscending();
                    String prop = order.getProperty().toLowerCase();
                    return switch (prop) {
                        case "id" -> asc ? rh.id.reviewId.asc() : rh.id.reviewId.desc();
                        default   -> asc ? rh.id.reviewId.asc() : rh.id.reviewId.desc();
                    };
                }).toArray(com.querydsl.core.types.OrderSpecifier[]::new))
                .offset(pageable.getOffset())
                .limit(pageable.getPageSize())
                .fetch();

        // total
        Long total = queryFactory
                .select(rh.count())
                .from(rh)
                .join(rh.review, r)
                .where(where)
                .fetchOne();

        return new PageImpl<>(rows, pageable, total == null ? 0L : total);
    }
}
