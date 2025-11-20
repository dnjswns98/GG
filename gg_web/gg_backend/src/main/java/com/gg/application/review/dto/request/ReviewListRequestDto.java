package com.gg.application.review.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

@Getter
@AllArgsConstructor
@Schema(name = "ReviewListRequest", description = "리뷰 목록 조회 검색/필터/정렬 파라미터")
public class ReviewListRequestDto {

    @Schema(description = "별점 하한 (이상 필터)", example = "3.5")
    private Float minRating;

    @Schema(description = "플레이타임 하한 (시간 단위, 이상 필터)", example = "1.5")
    private Float minPlaytime;

    @Schema(description = "작성/수정일 기간 시작", type = "string", format = "date", example = "2025-10-01")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate start;

    @Schema(description = "작성/수정일 기간 종료", type = "string", format = "date", example = "2025-11-21")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate end;
}
