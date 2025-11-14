package com.gg.application.game.dto.request;

import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.Explode;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.enums.ParameterStyle;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.List;

@Getter
@AllArgsConstructor
@Schema(name = "GameListRequest", description = "게임 목록 조회 검색/필터/정렬 파라미터")
public class GameListRequestDto {

    @Schema(description = "게임명 부분검색")
    @Size(max = 50, message = "검색어는 50자 이하여야 합니다.")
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
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate releasedFrom;

    @Schema(description = "출시일 상한", type = "string", format = "date")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate releasedTo;

    @ArraySchema(schema = @Schema(type = "integer"))
    @Parameter(
            description = "장르 ID (여러 개는 반복 또는 콤마)",
            in = ParameterIn.QUERY,
            array = @ArraySchema(schema = @Schema(type = "integer")),
            style = ParameterStyle.FORM,   // => ?categories=1&categories=2
            explode = Explode.TRUE
    )
    private List<Integer> genres;

    @ArraySchema(schema = @Schema(type = "integer"))
    @Parameter(
            description = "태그 ID (여러 개는 반복 또는 콤마)",
            in = ParameterIn.QUERY,
            array = @ArraySchema(schema = @Schema(type = "integer")),
            style = ParameterStyle.FORM,   // => ?categories=1&categories=2
            explode = Explode.TRUE
    )
    private List<Integer> tags;

    @ArraySchema(schema = @Schema(type = "integer"))
    @Parameter(
            description = "카테고리 ID (여러 개는 반복 또는 콤마)",
            in = ParameterIn.QUERY,
            array = @ArraySchema(schema = @Schema(type = "integer")),
            style = ParameterStyle.FORM,   // => ?categories=1&categories=2
            explode = Explode.TRUE
    )
    private List<Integer> categories;

    @ArraySchema(schema = @Schema(type = "string", allowableValues = {
            "windows", "mac", "linux"
    }))
    @Parameter(
            description = "지원 OS (windows|mac|linux), 여러 개 가능",
            in = ParameterIn.QUERY,
            array = @ArraySchema(schema = @Schema(type = "string")),
            style = ParameterStyle.FORM,
            explode = Explode.TRUE
    )
    private List<String> platforms;

    @ArraySchema(schema = @Schema(type = "string", allowableValues = {
            "ko", "en", "ja", "zh-cn", "zh-tw"
    }))
    @Parameter(
            description = "지원 언어 한국어, 영어, 일본어, 중국어 간체, 중국어 번체 (ko|en|ja|zh-cn|zh-tw), 여러 개 가능",
            in = ParameterIn.QUERY,
            array = @ArraySchema(schema = @Schema(type = "string")),
            style = ParameterStyle.FORM,
            explode = Explode.TRUE
    )
    private List<String> languages;
}
