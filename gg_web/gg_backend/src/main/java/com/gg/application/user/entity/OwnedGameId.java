package com.gg.application.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.Getter;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
@Getter
public class OwnedGameId implements Serializable {

    @Column(name = "user_id")
    private Integer userId;

    @Column(name = "game_id")
    private Long gameId;

    @Override
    public boolean equals(Object obj) {
        if (this == obj) return true;
        if (!(obj instanceof OwnedGameId)) return false;
        OwnedGameId ownedGameId = (OwnedGameId) obj;
        return Objects.equals(userId, ownedGameId.userId) &&
                Objects.equals(gameId, ownedGameId.gameId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, gameId);
    }
}
