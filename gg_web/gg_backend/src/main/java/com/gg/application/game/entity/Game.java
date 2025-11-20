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

    @Column(name = "game_name", columnDefinition = "text")
    private String gameName;

    @Column(name = "release_date")
    private LocalDate releaseDate;

    @Column(name = "game_initial_price")
    private Integer gameInitialPrice;

    @Column(name = "game_discount")
    private Integer gameDiscount;

    @Column(name = "game_final_price")
    private Integer gameFinalPrice;

    @Column(name = "game_description", columnDefinition = "text")
    private String gameDescription;

    @Column(name = "positive")
    private Integer positive;

    @Column(name = "negative")
    private Integer negative;

    @Column(name = "is_window", nullable = false, columnDefinition = "boolean default false")
    private Boolean isWindow;

    @Column(name = "is_mac", nullable = false, columnDefinition = "boolean default false")
    private Boolean isMac;

    @Column(name = "is_linux", nullable = false, columnDefinition = "boolean default false")
    private Boolean isLinux;

    @Column(name = "average_playtime_2weeks")
    private Integer averagePlaytime2weeks;

    @Column(name = "average_playtime_forever")
    private Integer averagePlaytimeForever;

    @Column(name = "peak_ccu")
    private Integer peakCcu;

    @Column(name = "avg_rating", nullable = false, columnDefinition = "float default 0.0")
    private Float avgRating;

    @Column(name = "like_count", columnDefinition = "int default 0")
    private Integer likeCount;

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
    private Boolean isDeleted;
}
