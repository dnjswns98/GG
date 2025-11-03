package com.gg.application.user.dto.response;

import lombok.*;

@Getter
@Builder
public class LikeGameResponseDto {
    private Long gameId;
    private String gameName;
    private String headerImage;
    private Integer gameInitialPrice;
}
