package com.gg.application.review.controller;

import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.review.dto.response.MyLikedReviewResponseDto;
import com.gg.application.review.service.ReviewHelpfulService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/review/help")
@RequiredArgsConstructor
public class ReviewHelpfulController {

    private final ReviewHelpfulService reviewHelpfulService;

    @PostMapping("/{reviewId}")
    public ResponseEntity<Void> addHelp(
            @PathVariable Integer reviewId,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();
        reviewHelpfulService.addHelpful(reviewId, user.getUserId());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{reviewId}")
    public ResponseEntity<Void> deleteHelp(
            @PathVariable Integer reviewId,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();
        reviewHelpfulService.deleteHelpful(reviewId, user.getUserId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @Operation(summary = "내가 도움돼요 누른 리뷰 목록", description = "로그인한 사용자가 helpful 누른 리뷰를 페이징해서 반환합니다.")
    public ResponseEntity<PageResponse<MyLikedReviewResponseDto>> getMyHelpfulReviews(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();

        PageResponse<MyLikedReviewResponseDto> body =
                reviewHelpfulService.getMyHelpfulReviews(user.getUserId(), page, size);
        return ResponseEntity.ok(body);
    }
}
