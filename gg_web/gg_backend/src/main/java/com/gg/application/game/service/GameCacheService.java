package com.gg.application.game.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameMediaResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.user.repository.UserRepository;
import com.github.benmanes.caffeine.cache.Cache;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Service
public class GameCacheService {

    private static final Logger log = LoggerFactory.getLogger(GameCacheService.class);
    private static final String COUNT_CACHE_KEY_PREFIX = "game_count:";
    private static final String TAG_FILTER_CACHE_KEY_PREFIX = "user_tag_filter:";
    private static final String GAME_DETAIL_CACHE_KEY_PREFIX = "game:detail:";
    private static final String GAME_MEDIA_CACHE_KEY_PREFIX = "game:media:";
    private static final String ATTRIBUTES_CACHE_KEY_PREFIX = "attributes:";

    private final Cache<Integer, Boolean> tagFilterCache;
    private final Cache<Long, GameDetailResponseDto> gameDetailCache;
    private final Cache<Long, GameMediaResponseDto> gameMediaCache;
    private final Cache<AttributeType, List<AttributeResponseDto>> attributesCache;
    private final Cache<String, Long> gameCountCache;

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    
    @Lazy
    private final UserRepository userRepository;

    @Value("${cache.redis.tag-filter.ttl-hours:1}")
    private long tagFilterTtlHours;
    
    @Value("${cache.redis.game-detail.ttl-hours:2}")
    private long gameDetailTtlHours;
    
    @Value("${cache.redis.game-media.ttl-hours:2}")
    private long gameMediaTtlHours;
    
    @Value("${cache.redis.attributes.ttl-hours:24}")
    private long attributesTtlHours;
    
    @Value("${cache.redis.game-count.ttl-hours:1}")
    private long gameCountTtlHours;

    public GameCacheService(
            @Qualifier("tagFilterCache") Cache<Integer, Boolean> tagFilterCache,
            @Qualifier("gameDetailCache") Cache<Long, GameDetailResponseDto> gameDetailCache,
            @Qualifier("gameMediaCache") Cache<Long, GameMediaResponseDto> gameMediaCache,
            @Qualifier("attributesCache") Cache<AttributeType, List<AttributeResponseDto>> attributesCache,
            @Qualifier("gameCountCache") Cache<String, Long> gameCountCache,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Lazy UserRepository userRepository
    ) {
        this.tagFilterCache = tagFilterCache;
        this.gameDetailCache = gameDetailCache;
        this.gameMediaCache = gameMediaCache;
        this.attributesCache = attributesCache;
        this.gameCountCache = gameCountCache;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.userRepository = userRepository;
    }

    private String getCountCacheKey(String filterHash) {
        return COUNT_CACHE_KEY_PREFIX + filterHash;
    }

    public Long getCachedCount(String filterHash) {
        if (filterHash == null || filterHash.isEmpty()) return null;

        Long cached = gameCountCache.getIfPresent(filterHash);
        if (cached != null) {
            log.debug("게임 count 인메모리 캐시 히트: filterHash={}", filterHash);
            return cached;
        }

        String key = getCountCacheKey(filterHash);
        String redisValue = redisTemplate.opsForValue().get(key);
        
        if (redisValue != null) {
            try {
                Long count = Long.parseLong(redisValue);
                gameCountCache.put(filterHash, count);
                log.debug("게임 count Redis 캐시 히트: filterHash={}", filterHash);
                return count;
            } catch (NumberFormatException e) {
                log.warn("게임 count Redis 값 파싱 실패: filterHash={}, value={}", filterHash, redisValue, e);
                redisTemplate.delete(key);
            }
        }

        return null;
    }

    public void setCachedCount(String filterHash, Long count) {
        if (filterHash == null || filterHash.isEmpty() || count == null) return;

        gameCountCache.put(filterHash, count);

        String key = getCountCacheKey(filterHash);
        try {
            redisTemplate.opsForValue().set(key, String.valueOf(count), gameCountTtlHours, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("게임 count Redis 캐시 저장 실패: filterHash={}, count={}", filterHash, count, e);
        }
    }

    @SuppressWarnings("deprecation")
    public void invalidateAllCountCache() {
        gameCountCache.invalidateAll();

        try {
            String pattern = COUNT_CACHE_KEY_PREFIX + "*";
            Set<String> keys = redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<Set<String>>) connection -> {
                Set<String> result = new java.util.HashSet<>();
                org.springframework.data.redis.core.Cursor<byte[]> cursor = connection.scan(
                        org.springframework.data.redis.core.ScanOptions.scanOptions()
                                .match(pattern)
                                .count(100)
                                .build());
                try {
                    while (cursor.hasNext()) {
                        byte[] keyBytes = cursor.next();
                        result.add(new String(keyBytes, java.nio.charset.StandardCharsets.UTF_8));
                    }
                } finally {
                    try {
                        cursor.close();
                    } catch (Exception e) {
                        log.debug("Cursor 닫기 실패", e);
                    }
                }
                return result;
            });
            
            if (keys != null && !keys.isEmpty()) {
                redisTemplate.delete(keys);
                log.debug("전체 count 캐시 무효화: {}건", keys.size());
            }
        } catch (Exception e) {
            log.error("전체 count 캐시 무효화 실패", e);
        }
    }

    @Transactional(readOnly = true)
    public Boolean getTagFilterEnabled(Integer userId) {
        if (userId == null) return true;

        Boolean cached = tagFilterCache.getIfPresent(userId);
        if (cached != null) {
            log.debug("tag_filter_enabled 인메모리 캐시 히트: userId={}", userId);
            return cached;
        }

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        String redisValue = redisTemplate.opsForValue().get(key);
        
        if (redisValue != null) {
            try {
                Boolean value = Boolean.parseBoolean(redisValue);
                tagFilterCache.put(userId, value);
                log.debug("tag_filter_enabled Redis 캐시 히트: userId={}", userId);
                return value;
            } catch (Exception e) {
                log.warn("tag_filter_enabled Redis 값 파싱 실패: userId={}, value={}", userId, redisValue, e);
                redisTemplate.delete(key);
            }
        }

        Boolean enabled = userRepository.findTagFilterEnabledByUserId(userId).orElse(true);
        
        tagFilterCache.put(userId, enabled);
        setTagFilterEnabled(userId, enabled);
        
        log.debug("tag_filter_enabled DB 조회: userId={}, enabled={}", userId, enabled);
        return enabled;
    }

    public void setTagFilterEnabled(Integer userId, Boolean enabled) {
        if (userId == null) return;

        tagFilterCache.put(userId, enabled);

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        String value = enabled != null ? String.valueOf(enabled) : "true";
        try {
            redisTemplate.opsForValue().set(key, value, tagFilterTtlHours, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("tag_filter_enabled Redis 캐시 저장 실패: userId={}, enabled={}", userId, enabled, e);
        }
    }

    public void invalidateTagFilterEnabled(Integer userId) {
        if (userId == null) return;

        tagFilterCache.invalidate(userId);

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        try {
            redisTemplate.delete(key);
            log.debug("tag_filter_enabled 캐시 무효화: userId={}", userId);
        } catch (Exception e) {
            log.error("tag_filter_enabled Redis 캐시 무효화 실패: userId={}", userId, e);
        }
    }

    public GameDetailResponseDto getCachedGameDetail(Long gameId) {
        if (gameId == null) return null;

        GameDetailResponseDto cached = gameDetailCache.getIfPresent(gameId);
        if (cached != null) {
            log.debug("게임 상세 정보 인메모리 캐시 히트: gameId={}", gameId);
            return cached;
        }

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            String redisValue = redisTemplate.opsForValue().get(key);
            if (redisValue != null) {
                GameDetailResponseDto detail = objectMapper.readValue(redisValue, GameDetailResponseDto.class);
                gameDetailCache.put(gameId, detail);
                log.debug("게임 상세 정보 Redis 캐시 히트: gameId={}", gameId);
                return detail;
            }
        } catch (Exception e) {
            log.warn("게임 상세 정보 Redis 캐시 조회 실패: gameId={}", gameId, e);
            redisTemplate.delete(key);
        }

        return null;
    }

    public void setCachedGameDetail(Long gameId, GameDetailResponseDto detail) {
        if (gameId == null || detail == null) return;

        gameDetailCache.put(gameId, detail);

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            String json = objectMapper.writeValueAsString(detail);
            redisTemplate.opsForValue().set(key, json, gameDetailTtlHours, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("게임 상세 정보 Redis 캐시 저장 실패: gameId={}", gameId, e);
        }
    }

    public void invalidateGameDetail(Long gameId) {
        if (gameId == null) return;

        gameDetailCache.invalidate(gameId);

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            redisTemplate.delete(key);
            log.debug("게임 상세 정보 캐시 무효화: gameId={}", gameId);
        } catch (Exception e) {
            log.error("게임 상세 정보 Redis 캐시 무효화 실패: gameId={}", gameId, e);
        }
    }

    public GameMediaResponseDto getCachedGameMedia(Long gameId) {
        if (gameId == null) return null;

        GameMediaResponseDto cached = gameMediaCache.getIfPresent(gameId);
        if (cached != null) {
            log.debug("게임 미디어 정보 인메모리 캐시 히트: gameId={}", gameId);
            return cached;
        }

        String key = GAME_MEDIA_CACHE_KEY_PREFIX + gameId;
        try {
            String redisValue = redisTemplate.opsForValue().get(key);
            if (redisValue != null) {
                GameMediaResponseDto media = objectMapper.readValue(redisValue, GameMediaResponseDto.class);
                gameMediaCache.put(gameId, media);
                log.debug("게임 미디어 정보 Redis 캐시 히트: gameId={}", gameId);
                return media;
            }
        } catch (Exception e) {
            log.warn("게임 미디어 정보 Redis 캐시 조회 실패: gameId={}", gameId, e);
            redisTemplate.delete(key);
        }

        return null;
    }

    public void setCachedGameMedia(Long gameId, GameMediaResponseDto media) {
        if (gameId == null || media == null) return;

        gameMediaCache.put(gameId, media);

        String key = GAME_MEDIA_CACHE_KEY_PREFIX + gameId;
        try {
            String json = objectMapper.writeValueAsString(media);
            redisTemplate.opsForValue().set(key, json, gameMediaTtlHours, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("게임 미디어 정보 Redis 캐시 저장 실패: gameId={}", gameId, e);
        }
    }

    public void invalidateGameMedia(Long gameId) {
        if (gameId == null) return;

        gameMediaCache.invalidate(gameId);

        String key = GAME_MEDIA_CACHE_KEY_PREFIX + gameId;
        try {
            redisTemplate.delete(key);
            log.debug("게임 미디어 정보 캐시 무효화: gameId={}", gameId);
        } catch (Exception e) {
            log.error("게임 미디어 정보 Redis 캐시 무효화 실패: gameId={}", gameId, e);
        }
    }

    public List<AttributeResponseDto> getCachedAttributes(AttributeType type) {
        if (type == null) return null;

        List<AttributeResponseDto> cached = attributesCache.getIfPresent(type);
        if (cached != null) {
            log.debug("속성 목록 인메모리 캐시 히트: type={}", type);
            return cached;
        }

        String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
        try {
            String redisValue = redisTemplate.opsForValue().get(key);
            if (redisValue != null) {
                List<AttributeResponseDto> attributes = objectMapper.readValue(
                    redisValue, 
                    new TypeReference<List<AttributeResponseDto>>() {}
                );
                attributesCache.put(type, attributes);
                log.debug("속성 목록 Redis 캐시 히트: type={}", type);
                return attributes;
            }
        } catch (Exception e) {
            log.warn("속성 목록 Redis 캐시 조회 실패: type={}", type, e);
            redisTemplate.delete(key);
        }

        return null;
    }

    public void setCachedAttributes(AttributeType type, List<AttributeResponseDto> attributes) {
        if (type == null || attributes == null) return;

        attributesCache.put(type, attributes);

        String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
        try {
            String json = objectMapper.writeValueAsString(attributes);
            redisTemplate.opsForValue().set(key, json, attributesTtlHours, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("속성 목록 Redis 캐시 저장 실패: type={}", type, e);
        }
    }

    @SuppressWarnings("deprecation")
    public void invalidateAttributes(AttributeType type) {
        if (type == null) {
            attributesCache.invalidateAll();
            
            try {
                String pattern = ATTRIBUTES_CACHE_KEY_PREFIX + "*";
                Set<String> keys = redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<Set<String>>) connection -> {
                    Set<String> result = new java.util.HashSet<>();
                    org.springframework.data.redis.core.Cursor<byte[]> cursor = connection.scan(
                            org.springframework.data.redis.core.ScanOptions.scanOptions()
                                    .match(pattern)
                                    .count(100)
                                    .build());
                    try {
                        while (cursor.hasNext()) {
                            byte[] keyBytes = cursor.next();
                            result.add(new String(keyBytes, java.nio.charset.StandardCharsets.UTF_8));
                        }
                    } finally {
                        try {
                            cursor.close();
                        } catch (Exception e) {
                            log.debug("Cursor 닫기 실패", e);
                        }
                    }
                    return result;
                });
                if (keys != null && !keys.isEmpty()) {
                    redisTemplate.delete(keys);
                    log.debug("모든 속성 목록 캐시 무효화: {}건", keys.size());
                }
            } catch (Exception e) {
                log.error("속성 목록 Redis 캐시 무효화 실패", e);
            }
        } else {
            attributesCache.invalidate(type);
            
            String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
            try {
                redisTemplate.delete(key);
                log.debug("속성 목록 캐시 무효화: type={}", type);
            } catch (Exception e) {
                log.error("속성 목록 Redis 캐시 무효화 실패: type={}", type, e);
            }
        }
    }

    public void logCacheStats() {
        log.info("=== 캐시 통계 ===");
        log.info("TagFilter Cache: {}", tagFilterCache.stats());
        log.info("GameDetail Cache: {}", gameDetailCache.stats());
        log.info("GameMedia Cache: {}", gameMediaCache.stats());
        log.info("Attributes Cache: {}", attributesCache.stats());
        log.info("GameCount Cache: {}", gameCountCache.stats());
    }
}

