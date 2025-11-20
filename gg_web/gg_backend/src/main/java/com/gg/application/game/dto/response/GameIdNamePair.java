package com.gg.application.game.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class GameIdNamePair {

    private Long gameId;
    private String name;
}
