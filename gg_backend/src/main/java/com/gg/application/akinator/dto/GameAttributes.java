package com.gg.application.akinator.dto;

import com.gg.application.game.entity.Game;
import lombok.*;

import java.util.List;

@Getter
@Builder
@Setter
@AllArgsConstructor
@EqualsAndHashCode
public class GameAttributes {
    private Game game;
    private List<String> genres;
    private List<String> tags;
}
