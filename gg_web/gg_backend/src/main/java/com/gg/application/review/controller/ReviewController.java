package com.gg.application.review.controller;

import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.review.dto.request.ReviewListRequestDto;
import com.gg.application.review.dto.request.ReviewRequestDto;
import com.gg.application.review.dto.response.MyReviewListItemDto;
import com.gg.application.review.dto.response.MyReviewResponseDto;
import com.gg.application.review.dto.response.ReviewListResponseDto;
import com.gg.application.review.service.ReviewService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/review")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping("/{gameId}")
    public ResponseEntity<Void> create(
            @PathVariable Long gameId,
            @AuthenticationPrincipal CustomUserDetails user,
            @RequestBody ReviewRequestDto req
    ) {
        if (user == null) return ResponseEntity.status(401).build();
        reviewService.createReview(gameId, user.getUserId(), req);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @DeleteMapping("/{reviewId}")
    public ResponseEntity<Void> delete(
            @PathVariable Integer reviewId,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();
        reviewService.deleteMyReview(reviewId, user.getUserId());
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{gameId}/{reviewId}")
    public ResponseEntity<Void> updateMyReview(
            @PathVariable Integer reviewId,
            @PathVariable Long gameId,
            @RequestBody ReviewRequestDto req,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();
        reviewService.updateMyReview(reviewId, gameId, user.getUserId(), req);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{gameId}/list")
    @Operation(summary = "게임별 리뷰 목록", description = "리뷰 목록 조회(필터/정렬) — 기본 정렬: helpful desc")
    public ResponseEntity<PageResponse<ReviewListResponseDto>> getGameReviews(
            @PathVariable Long gameId,
            @ParameterObject @ModelAttribute ReviewListRequestDto req,
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기")      @RequestParam(defaultValue = "20") int size,
            @Parameter(description = "정렬 키(rating | playtime | updatedAt | helpful)")
            @RequestParam(defaultValue = "helpful") String sort,
            @Parameter(description = "정렬 방향(asc|desc)")
            @RequestParam(defaultValue = "desc") String order,
            @Parameter(hidden = true)
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        Integer userId = (user != null) ? user.getUserId() : null;
        PageResponse<ReviewListResponseDto> body = reviewService.getGameReviews(gameId, req, page, size, sort, order, userId);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/{gameId}/me")
    @Operation(summary = "해당 게임에 대한 내 리뷰 조회", description = "로그인 사용자의 단건 리뷰 반환")
    public ResponseEntity<MyReviewResponseDto> getMyReview(
            @PathVariable Long gameId,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) {
            return ResponseEntity.status(401).build();
        }

        MyReviewResponseDto dto = reviewService.getMyReview(gameId, user.getUserId());
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/me")
    @Operation(summary = "내가 쓴 리뷰 목록", description = "로그인한 사용자의 리뷰 목록을 최신순(createdAt DESC)으로 반환합니다.")
    public ResponseEntity<PageResponse<MyReviewListItemDto>> getMyReviews(
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기") @RequestParam(defaultValue = "20") int size,
            @Parameter(hidden = true) @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();

        PageResponse<MyReviewListItemDto> body = reviewService.getMyReviewList(user.getUserId(), page, size);
        return ResponseEntity.ok(body);
    }
}
