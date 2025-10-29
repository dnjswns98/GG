package com.gg.application.user.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "like_games")
@Getter
@Setter
@NoArgsConstructor
@IdClass(LikeGamesId.class)
public class LikeGames {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Id
    @Column(name = "game_id", nullable = false)
    private Long gameId;
}
