package com.gg.application.user.dto.response;

import lombok.*;

import java.util.List;

@Getter
@Builder
public class LikeGameResponseDto {
    private Long gameId;
    private String gameName;
    private Integer gameInitialPrice;
    private Integer gameDiscount;
    private Integer gameFinalPrice;
    private Float rating;
    private String headerImage;
    private Integer likeCount;

    private List<String> genres;
}
