package com.gg.application.review.repository;

import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ReviewRepositoryCustom {
    Page<ReviewListResponseDto> searchGameReviews(
            Long gameId,
            ReviewListRequestDto req,
            String sort,   // helpful | rating | playtime | createdAt
            String order,  // asc | desc
            Pageable pageable
    );
}
