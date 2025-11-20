package com.gg.application.game.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GameMediaResponseDto {
    private Long gameId;
    private String headerImage;
    private List<String> screenshots;
    private List<String> movies;
}
