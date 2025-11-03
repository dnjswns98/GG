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
public class MyReviewResponseDto {
    private Integer reviewId;
    private String authorName;
    private Float rating;
    private Float playtime;
    private String content;
    private Long helpfulCount; // 도움돼요 수
    private Boolean myHelpful; // 도움돼요 눌렀는지
    private LocalDateTime createdAt;
}
