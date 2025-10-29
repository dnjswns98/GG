package com.gg.application.user.entity;

import com.gg.application.game.entity.Game;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "like_games")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class LikeGames {

    @EmbeddedId
    private LikeGamesId id;

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("userId")
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("gameId")
    @JoinColumn(name = "game_id", nullable = false)
    private Game game;

    @Id
    @Column(name = "game_id", nullable = false)
    private Long gameId;
}
