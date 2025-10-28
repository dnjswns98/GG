package com.gg.application.game.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Schema(name = "GameListRequest", description = "게임 목록 조회 검색/필터/정렬 파라미터")
public class GameListRequestDto {

    @Schema(description = "게임명 부분검색")
    private String q;

    @Schema(description = "최종가 하한")
    private Integer minPrice;

    @Schema(description = "최종가 상한")
    private Integer maxPrice;

    @Schema(description = "평점 하한")
    private Float minRating;

    @Schema(description = "최소 할인율(%)")
    private Integer discountFrom;

    @Schema(description = "출시일 하한", type = "string", format = "date")
    private LocalDate releasedFrom;

    @Schema(description = "출시일 상한", type = "string", format = "date")
    private LocalDate releasedTo;

    @Schema(description = "장르(OR 매칭)")
    private List<String> genres;

    @Schema(description = "태그(OR 매칭)")
    private List<String> tags;

    @Schema(description = "카테고리(OR 매칭)")
    private List<String> categories;

    @Schema(description = "정렬 키(rating|price|releaseDate|discount|like)")
    private String sort;

    @Schema(description = "정렬 방향(asc|desc)")
    private String order;
}
