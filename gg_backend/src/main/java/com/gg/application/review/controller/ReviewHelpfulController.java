package com.gg.application.review.controller;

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
}
