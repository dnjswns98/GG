package com.gg.application.user.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@AllArgsConstructor
@Builder
@Getter
public class OwnedGameRequestDto {
    private Integer userId;
    private Long gameId;
    private Integer playtime2weeks;
    private Integer playtimeForever;
}
