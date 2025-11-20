package com.gg.application.game.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class GameAttributeId implements Serializable {

    @Column(name = "game_id") private Long gameId;
    @Column(name = "attribute_id") private int attributeId;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof GameAttributeId)) return false;
        GameAttributeId that = (GameAttributeId) o;
        return Objects.equals(gameId, that.gameId) &&
                Objects.equals(attributeId, that.attributeId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(gameId, attributeId);
    }
}
