package com.gg.application.user.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.DynamicUpdate;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@EntityListeners(AuditingEntityListener.class)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@DynamicUpdate
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) // SERIAL
    @Column(name = "user_id")
    private Integer userId;

    @Column(name = "steam_id", nullable = false)
    private Long steamId;

    @Column(name = "user_name", nullable = false, length = 20)
    private String userName;

    @Column(name = "refresh_token")
    private String refreshToken;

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

    @Column(name = "tag_filter_enabled", nullable = false, columnDefinition = "boolean default true")
    private boolean tagFilterEnabled;

    @Column(name = "avatar_url") // 아바타 URL 추가
    private String avatarUrl;

    @Builder
    public User(Long steamId, String userName, String avatarUrl, Boolean tag) {
        this.steamId = steamId;
        this.userName = userName;
        this.avatarUrl = avatarUrl;
        this.tagFilterEnabled = tag;
    }

    /**
     * 삭제 처리 메서드 (Soft Delete)
     */
    public void softDelete() {
        this.isDeleted = true;
        this.deletedAt = LocalDateTime.now();
        this.refreshToken = null;
    }

    // 삭제 복구 처리
    public void reactivate(String name) {
        this.isDeleted = false;
        this.deletedAt = null;
        this.userName = name;
    }

    public void reactivate(String name, String avatarUrl) {
        this.isDeleted = false;
        this.deletedAt = null;
        this.userName = name;
        this.avatarUrl = avatarUrl;
    }

    /**
     * 닉네임 변경 등 업데이트 시 호출
     */
    public void updateUserName(String newName) {
        this.userName = newName;
    }

    public void updateAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }

    public void updateRefreshToken(String refreshToken) {
        this.refreshToken = refreshToken;
    }
}

