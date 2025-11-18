package com.gg.application.game.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * 캐시 타입을 정의하는 Enum
 * 각 캐시 타입별로 다른 설정(TTL, 크기 등)을 적용할 수 있습니다.
 */
@Getter
@RequiredArgsConstructor
public enum CacheType {
    /**
     * 사용자 tag_filter_enabled 설정 캐시
     */
    TAG_FILTER("tag-filter", 30, 10000),
    
    /**
     * 게임 상세 정보 캐시
     */
    GAME_DETAIL("game-detail", 60, 1000),
    
    /**
     * 게임 미디어 정보 캐시 (headerImage, screenshots, movies)
     */
    GAME_MEDIA("game-media", 120, 1000),
    
    /**
     * 속성 목록 캐시
     */
    ATTRIBUTES("attributes", 720, 10),
    
    /**
     * 게임 목록 count 캐시
     */
    GAME_COUNT("game-count", 30, 1000);

    private final String cacheName;
    private final int expiredAfterWrite; // 분 단위
    private final int maximumSize;
}

