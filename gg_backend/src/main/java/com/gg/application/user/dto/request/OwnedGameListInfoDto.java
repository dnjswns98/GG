package com.gg.application.user.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Builder
@Getter
@AllArgsConstructor
public class OwnedGameListInfoDto {

    private Long gameId;
    private String gameName;
    private Float rating;
    private Integer likeCount;
    private Integer playtime2weeks;
    private Integer playtimeForever;
    private String headerImage;
}
