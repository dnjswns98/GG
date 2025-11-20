package com.gg.config;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameMediaResponseDto;
import com.gg.application.game.entity.AttributeType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Caffeine 인메모리 캐시 설정
 * 1차 캐시로 사용되며, Redis(2차 캐시)보다 빠른 조회를 제공합니다.
 */
@Configuration
public class CaffeineCacheConfig {

    // Tag Filter 캐시 설정
    @Value("${cache.caffeine.tag-filter.max-size:10000}")
    private long tagFilterMaxSize;
    
    @Value("${cache.caffeine.tag-filter.expire-after-write-minutes:30}")
    private long tagFilterExpireMinutes;

    // Game Detail 캐시 설정
    @Value("${cache.caffeine.game-detail.max-size:1000}")
    private long gameDetailMaxSize;
    
    @Value("${cache.caffeine.game-detail.expire-after-write-hours:1}")
    private long gameDetailExpireHours;

    // Game Media 캐시 설정
    @Value("${cache.caffeine.game-media.max-size:1000}")
    private long gameMediaMaxSize;
    
    @Value("${cache.caffeine.game-media.expire-after-write-hours:2}")
    private long gameMediaExpireHours;

    // Attributes 캐시 설정
    @Value("${cache.caffeine.attributes.max-size:10}")
    private long attributesMaxSize;
    
    @Value("${cache.caffeine.attributes.expire-after-write-hours:12}")
    private long attributesExpireHours;

    // Game Count 캐시 설정
    @Value("${cache.caffeine.game-count.max-size:1000}")
    private long gameCountMaxSize;
    
    @Value("${cache.caffeine.game-count.expire-after-write-minutes:30}")
    private long gameCountExpireMinutes;

    /**
     * 사용자 tag_filter_enabled 설정용 인메모리 캐시
     */
    @Bean("tagFilterCache")
    public Cache<Integer, Boolean> tagFilterCache() {
        return Caffeine.newBuilder()
                .maximumSize(tagFilterMaxSize)
                .expireAfterWrite(tagFilterExpireMinutes, TimeUnit.MINUTES)
                .recordStats()
                .build();
    }

    /**
     * 게임 상세 정보용 인메모리 캐시
     */
    @Bean("gameDetailCache")
    public Cache<Long, GameDetailResponseDto> gameDetailCache() {
        return Caffeine.newBuilder()
                .maximumSize(gameDetailMaxSize)
                .expireAfterWrite(gameDetailExpireHours, TimeUnit.HOURS)
                .recordStats()
                .build();
    }

    /**
     * 게임 미디어 정보용 인메모리 캐시
     */
    @Bean("gameMediaCache")
    public Cache<Long, GameMediaResponseDto> gameMediaCache() {
        return Caffeine.newBuilder()
                .maximumSize(gameMediaMaxSize)
                .expireAfterWrite(gameMediaExpireHours, TimeUnit.HOURS)
                .recordStats()
                .build();
    }

    /**
     * 속성 목록용 인메모리 캐시
     */
    @Bean("attributesCache")
    public Cache<AttributeType, List<AttributeResponseDto>> attributesCache() {
        return Caffeine.newBuilder()
                .maximumSize(attributesMaxSize)
                .expireAfterWrite(attributesExpireHours, TimeUnit.HOURS)
                .recordStats()
                .build();
    }

    /**
     * 게임 목록 count용 인메모리 캐시
     */
    @Bean("gameCountCache")
    public Cache<String, Long> gameCountCache() {
        return Caffeine.newBuilder()
                .maximumSize(gameCountMaxSize)
                .expireAfterWrite(gameCountExpireMinutes, TimeUnit.MINUTES)
                .recordStats()
                .build();
    }
}

