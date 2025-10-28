package com.gg.application.game.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedBy;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "games")
@EntityListeners(AuditingEntityListener.class)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Game {

    @Id
    @Column(name = "game_id")
    private Long id;

    @Lob
    @Column(name = "game_name", columnDefinition = "text")
    private String gameName;

    @Column(name = "release_date")
    private LocalDate releaseDate;

    @Column(name = "game_initial_price")
    private int gameInitialPrice;

    @Column(name = "game_discount")
    private int gameDiscount;

    @Column(name = "game_final_price")
    private int gameFinalPrice;

    @Column(name = "game_description", columnDefinition = "text")
    private String gameDescription;

    @Column(name = "positive")
    private int positive;

    @Column(name = "negative")
    private int negative;

    @Column(name = "is_window", nullable = false, columnDefinition = "boolean default false")
    private boolean isWindow;

    @Column(name = "is_mac", nullable = false, columnDefinition = "boolean default false")
    private boolean isMac;

    @Column(name = "is_linux", nullable = false, columnDefinition = "boolean default false")
    private boolean isLinux;

    @Column(name = "average_playtime_2weeks")
    private int averagePlaytime2weeks;

    @Column(name = "average_playtime_forever")
    private int averagePlaytimeForever;

    @Column(name = "peak_ccu")
    private int peakCcu;

    @Column(name = "rating", columnDefinition = "REAL default 0.0")
    private float rating;

    @Column(name = "like_count", columnDefinition = "int default 0")
    private int likeCount;

    @Lob
    @Column(name = "header_image", columnDefinition = "text")
    private String headerImage;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "is_deleted", nullable = false, columnDefinition = "boolean default false")
    private boolean isDeleted;
}
