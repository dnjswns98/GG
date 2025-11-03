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
public class ReviewListResponseDto {
    private Integer reviewId;
    private Integer authorId;
    private String authorName;
    private Long gameId;
    private String content;
    private Float rating;
    private Float playtime;        // 평가 당시 플레이타임
    private Long helpfulCount;     // 도움돼요 수
    private Boolean myHelpful;     // 내가 도움돼요 눌렀는지
    private LocalDateTime createdAt;
}
