package com.gg.application.game.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@Builder
@AllArgsConstructor
public class GameListResponseDto {
    private Long gameId;
    private String gameName;
    private Integer gameInitialPrice;
    private Integer gameDiscount;
    private Integer gameFinalPrice;
    private Float rating;
    private String headerImage;

    private List<String> genres;
}
