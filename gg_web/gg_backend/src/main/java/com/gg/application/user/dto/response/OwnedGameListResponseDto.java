package com.gg.application.user.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
@AllArgsConstructor
public class OwnedGameListResponseDto {

    private Long gameId;
    private String gameName;
    private Float rating;
    private Integer likeCount;
    private Integer playtime2weeks;
    private Integer playtimeForever;
    private String headerImage;

    private List<String> genres;
}
