package com.gg.application.review.repository;

import com.gg.application.review.entity.ReviewHelpful;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;


public interface ReviewHelpfulRepositoryCustom {
    Page<ReviewHelpful> findMyHelpfulReviewsFiltered(Integer userId, Pageable pageable, boolean applyFilter);
}
