package com.gg.application.review.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MyLikedReviewResponseDto {
    private Integer reviewId;
    private Long gameId;
    private String gameName;
    private String authorName;
    private Float playtime;
    private Float rating;
    private String content;
    private LocalDateTime createdAt;
}
