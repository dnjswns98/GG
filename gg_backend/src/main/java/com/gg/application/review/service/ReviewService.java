package com.gg.application.review.service;

import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.request.ReviewRequestDto;
import com.gg.application.review.dto.response.MyReviewListItemDto;
import com.gg.application.review.dto.response.MyReviewResponseDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import com.gg.application.review.entity.Review;
import com.gg.application.review.repository.ReviewHelpfulRepository;
import com.gg.application.review.repository.ReviewHelpfulRepository.CountProjection;
import com.gg.application.review.repository.ReviewRepository;
import com.gg.application.user.entity.OwnedGame;
import com.gg.application.user.entity.User;
import com.gg.application.user.repository.OwnedGameRepository;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.game.service.GameService;
import com.gg.application.game.service.GameCacheService;
import com.gg.common.exception.NotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final UserRepository userRepository;
    private final GameRepository gameRepository;
    private final ReviewRepository reviewRepository;
    private final OwnedGameRepository ownedGameRepository;
    private final ReviewHelpfulRepository reviewHelpfulRepository;
    private final GameService gameService;
    private final GameCacheService gameCacheService;

    @Transactional
    public void createReview(Long gameId, Integer userId, ReviewRequestDto req) {
        if (req == null) throw new IllegalArgumentException("body is required");
        if (req.getContent() == null || req.getContent().isBlank())
            throw new IllegalArgumentException("내용이 있어야 합니다.");
        if (req.getContent().length() > 100)
            throw new IllegalArgumentException("리뷰 내용은 100자 이하여야 합니다.");

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user not found"));
        Game game = gameRepository.findById(gameId)
                .orElseThrow(() -> new IllegalArgumentException("game not found"));

        // 게임 보유자만 작성 가능
        OwnedGame ownedGame = ownedGameRepository.findByUser_UserIdAndGame_Id(userId, gameId)
                .orElseThrow(() -> new IllegalStateException("보유하지 않은 게임에는 리뷰를 작성할 수 없습니다."));

        // 이미 리뷰 작성한게 있다면
        if (reviewRepository.existsByUser_UserIdAndGame_Id(userId, gameId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 이 게임에 작성한 리뷰가 있습니다.");
        }

        // 평점 범위 확인
        if (req.getRating() != null) {
            float r = req.getRating();
            if (r < 0.0f || r > 5.0f) {
                throw new IllegalArgumentException("평점은 0.0~5.0 범위여야 합니다.");
            }
        }

        float playtimeHours = Math.round((ownedGame.getPlaytimeForever() / 60f) * 10f) / 10f;

        Review review = Review.of(user, game, req.getContent(), req.getRating(), playtimeHours);
        reviewRepository.save(review);

        // 게임 평점 갱신
        gameService.refreshGameRating(gameId);
    }

    @Transactional
    public void deleteMyReview(Integer reviewId, Integer userId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new NotFoundException("리뷰가 존재하지 않습니다."));

        if (!review.getUser().getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "삭제 권한이 없습니다.");
        }

        Long gameId = review.getGame().getId();

        reviewHelpfulRepository.deleteAllByReviewId(reviewId);

        reviewRepository.delete(review);

        // 게임 평점 갱신
        gameService.refreshGameRating(gameId);
    }

    @Transactional
    public void updateMyReview(Integer reviewId, Long gameId, Integer userId, ReviewRequestDto req){
        if (req.getContent() == null || req.getContent().isBlank())
            throw new IllegalArgumentException("내용이 있어야 합니다.");
        if (req.getContent().length() > 100)
            throw new IllegalArgumentException("리뷰 내용은 100자 이하여야 합니다.");

        Review review = reviewRepository.findByIdAndUser_UserId(reviewId, userId)
                .orElseThrow(() -> new IllegalArgumentException("리뷰가 없거나 권한이 없습니다."));

        OwnedGame ownedGame = ownedGameRepository.findByUser_UserIdAndGame_Id(userId, gameId)
                .orElseThrow(() -> new IllegalStateException("보유하지 않은 게임에는 리뷰를 작성할 수 없습니다."));

        if (req.getRating() != null) {
            float r = req.getRating();
            if (r < 0.0f || r > 5.0f) {
                throw new IllegalArgumentException("평점은 0.0~5.0 범위여야 합니다.");
            }
        }

        float playtimeHours = Math.round((ownedGame.getPlaytimeForever() / 60f) * 10f) / 10f;

        // 평점이 변경되었는지 확인
        boolean ratingChanged = req.getRating() != null && 
                !req.getRating().equals(review.getRating());

        review.update(req.getContent(), req.getRating(), playtimeHours);

        // 평점이 변경되었으면 갱신
        if (ratingChanged) {
            gameService.refreshGameRating(gameId);
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<ReviewListResponseDto> getGameReviews(
            Long gameId,
            ReviewListRequestDto req,
            int page, int size,
            String sort, String order,
            Integer userId // 로그인 안 했으면 null
    ) {
        Pageable pageable = PageRequest.of(page, size);

        // 1) Impl 쿼리 호출 (myHelpful=false 상태로 들어옴)
        Page<ReviewListResponseDto> p = reviewRepository.searchGameReviews(gameId, req, sort, order, pageable);

        String normalizedSort  = (sort  == null || sort.isBlank())  ? "helpful" : sort;
        String normalizedOrder = (order == null || order.isBlank()) ? "desc" : order;

        // 2) 로그인 시에만 ‘내 도움’ 병합
        if (userId == null || p.isEmpty()) {
            return PageResponse.of(p, normalizedSort, normalizedOrder);
        }

        List<Integer> reviewIds = p.getContent().stream()
                .map(ReviewListResponseDto::getReviewId)
                .toList();

        Set<Integer> myIds = reviewHelpfulRepository.findMyHelpfulIds(userId, reviewIds);

        // 3) myHelpful 적용해서 새 리스트로 재구성
        List<ReviewListResponseDto> updated = p.getContent().stream()
                .map(d -> ReviewListResponseDto.builder()
                        .reviewId(d.getReviewId())
                        .authorId(d.getAuthorId())
                        .authorName(d.getAuthorName())
                        .gameId(d.getGameId())
                        .content(d.getContent())
                        .rating(d.getRating())
                        .playtime(d.getPlaytime())
                        .helpfulCount(d.getHelpfulCount())
                        .myHelpful(myIds.contains(d.getReviewId()))
                        .createdAt(d.getCreatedAt())
                        .build()
                )
                .toList();

        Page<ReviewListResponseDto> merged = new PageImpl<>(updated, pageable, p.getTotalElements());

        return PageResponse.of(merged, normalizedSort, normalizedOrder);
    }

    @Transactional(readOnly = true)
    public MyReviewResponseDto getMyReview(Long gameId, Integer userId) {

        boolean enabled = true;
        if (userId == null) enabled = true;
        else {
            // Redis 캐시에서 조회
            Boolean cached = gameCacheService.getTagFilterEnabled(userId);
            enabled = cached != null ? cached : true;
        }

        return reviewRepository.findMyReviewFiltered(userId, gameId, enabled)
                .map(r -> {
                    Long helpfulCount = reviewHelpfulRepository.countByReview_Id(r.getId());
                    Boolean myHelpful = reviewHelpfulRepository.existsByReview_IdAndUser_UserId(r.getId(), userId);
                    return new MyReviewResponseDto(
                            r.getId(),
                            r.getUser().getUserName(),
                            r.getRating(),
                            r.getPlaytime(),
                            r.getContent(),
                            helpfulCount,
                            myHelpful,
                            r.getCreatedAt()
                    );
                })
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public PageResponse<MyReviewListItemDto> getMyReviewList(Integer userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));

        boolean enabled = true;
        if (userId == null) enabled = true;
        else {
            // Redis 캐시에서 조회
            Boolean cached = gameCacheService.getTagFilterEnabled(userId);
            enabled = cached != null ? cached : true;
        }

        // 내 리뷰 목록
        Page<Review> p = reviewRepository.findMyReviewsFiltered(userId, pageable,  enabled);
        List<Review> reviews = p.getContent();

        // helpfulCount 일괄 조회
        final Map<Integer, Long> helpfulMap =
                reviews.isEmpty()
                        ? Collections.emptyMap()
                        : reviewHelpfulRepository.countByReviewIdsGroupBy(
                                reviews.stream().map(Review::getId).collect(Collectors.toList())
                        ).stream()
                        .collect(Collectors.toMap(CountProjection::getReviewId, CountProjection::getCnt));

        // DTO 매핑
        List<MyReviewListItemDto> content = reviews.stream()
                .map(r -> MyReviewListItemDto.builder()
                        .reviewId(r.getId())
                        .gameId(r.getGame().getId())
                        .gameName(r.getGame().getGameName())
                        .rating(r.getRating())
                        .playtime(r.getPlaytime())
                        .content(r.getContent())
                        .helpfulCount(helpfulMap.getOrDefault(r.getId(), 0L))
                        .createdAt(r.getCreatedAt())
                        .updatedAt(r.getUpdatedAt())
                        .build())
                .toList();

        Page<MyReviewListItemDto> mapped = new PageImpl<>(content, pageable, p.getTotalElements());
        return PageResponse.of(mapped, "createdAt", "desc");
    }
}
