package com.gg.application.review.repository;

import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import com.gg.application.review.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Optional;

public interface ReviewRepositoryCustom {
    Page<ReviewListResponseDto> searchGameReviews(
            Long gameId,
            ReviewListRequestDto req,
            String sort,   // helpful | rating | playtime | createdAt
            String order,  // asc | desc
            Pageable pageable
    );
    Page<Review> findMyReviewsFiltered(Integer userId, Pageable pageable, boolean applyFilter);
    Optional<Review> findMyReviewFiltered(Integer userId, Long gameId, boolean applyFilter);
}
