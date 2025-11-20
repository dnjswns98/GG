package com.gg.application.review.dto.response;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MyReviewListItemDto {
    private Integer reviewId;
    private Long gameId;
    private String gameName;
    private Float rating;
    private Float playtime;
    private String content;
    private Long helpfulCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
