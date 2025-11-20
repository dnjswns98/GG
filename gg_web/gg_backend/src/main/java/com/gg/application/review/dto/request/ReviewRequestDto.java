package com.gg.application.review.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class ReviewRequestDto {
    @Size(max = 100, message = "리뷰 내용은 100자 이하여야 합니다.")
    private String content;
    private Float rating;
}
