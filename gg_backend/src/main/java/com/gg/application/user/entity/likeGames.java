package com.gg.application.user.entity;

import com.gg.application.game.entity.Game;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "likeGames")
@Data
@AllArgsConstructor
@NoArgsConstructor
public class likeGames {
    @Id
    @JoinColumn(name = "user_id", insertable = false, updatable = false)
    private Long userId;

    @Id
    @JoinColumn(name = "game_id", insertable = false, updatable = false)
    private Long gameId;
}
