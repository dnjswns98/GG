package com.gg.application.review.service;

import com.gg.application.review.entity.ReviewHelpfulId;
import com.gg.application.review.repository.ReviewHelpfulRepository;
import com.gg.application.review.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class ReviewHelpfulService {

    private final ReviewHelpfulRepository reviewHelpfulRepository;
    private final ReviewRepository reviewRepository;

    @Transactional
    public void addHelpful(Integer reviewId, Integer userId) {
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "리뷰가 존재하지 않습니다.");
        }

        reviewHelpfulRepository.insertIfAbsent(reviewId, userId);
    }

    @Transactional
    public void deleteHelpful(Integer reviewId, Integer userId) {
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "리뷰가 존재하지 않습니다.");
        }

        ReviewHelpfulId id = new ReviewHelpfulId(reviewId, userId);

        if(!reviewHelpfulRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "해당 리뷰 도움은 존재하지 않습니다.");
        }

        reviewHelpfulRepository.deleteById(id);
    }
}
