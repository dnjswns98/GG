package com.gg.application.game.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class PlayerRankingResponseDto {
    private Long gameId;
    private Integer playerCount;
    private Integer rank;
    private String gameName;
    private Integer gameInitialPrice;
    private Integer gameDiscount;
    private Integer gameFinalPrice;
    private Float rating;
    private String headerImage;
    private List<String> genres;
}

