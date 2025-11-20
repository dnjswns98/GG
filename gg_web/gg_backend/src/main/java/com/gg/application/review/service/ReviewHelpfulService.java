package com.gg.application.review.service;

import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.review.dto.response.MyLikedReviewResponseDto;
import com.gg.application.review.entity.Review;
import com.gg.application.review.entity.ReviewHelpful;
import com.gg.application.review.entity.ReviewHelpfulId;
import com.gg.application.review.repository.ReviewHelpfulRepository;
import com.gg.application.review.repository.ReviewRepository;
import com.gg.application.game.service.GameCacheService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ReviewHelpfulService {

    private final ReviewHelpfulRepository reviewHelpfulRepository;
    private final ReviewRepository reviewRepository;
    private final GameCacheService gameCacheService;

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

    @Transactional(readOnly = true)
    public PageResponse<MyLikedReviewResponseDto> getMyHelpfulReviews(Integer userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"));

        boolean enabled = true; // 기본 적용
        if (userId != null) {
            // Redis 캐시에서 조회
            Boolean cached = gameCacheService.getTagFilterEnabled(userId);
            enabled = cached != null ? cached : true;
        }

        Page<ReviewHelpful> p = reviewHelpfulRepository.findMyHelpfulReviewsFiltered(userId, pageable, enabled);

        List<MyLikedReviewResponseDto> content = p.getContent().stream()
                .map(rh -> {
                    Review review = rh.getReview();
                    return MyLikedReviewResponseDto.builder()
                            .reviewId(review.getId())
                            .gameId(review.getGame().getId())
                            .gameName(review.getGame().getGameName())
                            .authorName(review.getUser().getUserName())
                            .rating(review.getRating())
                            .playtime(review.getPlaytime())
                            .content(review.getContent())
                            .createdAt(review.getCreatedAt())
                            .build();
                })
                .toList();

        Page<MyLikedReviewResponseDto> mapped = new PageImpl<>(content, pageable, p.getTotalElements());
        return PageResponse.of(mapped, "id", "desc");
    }
}
