package com.gg.application.user.entity;

import com.gg.application.game.entity.Game;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "like_games")
@Getter
@Setter
@NoArgsConstructor
public class LikeGames {

    @EmbeddedId
    private LikeGamesId id;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @MapsId("gameId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "game_id", nullable = false)
    private Game game;
}
