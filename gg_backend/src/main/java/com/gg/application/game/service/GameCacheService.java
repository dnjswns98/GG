package com.gg.application.game.service;

import com.gg.application.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * 게임 평점(Rating) 캐시 서비스
 * Redis를 사용하여 게임 평점을 캐싱하고 관리합니다.
 */
@Service
public class GameCacheService {

    private static final Logger log = LoggerFactory.getLogger(GameCacheService.class);
    private static final String COUNT_CACHE_KEY_PREFIX = "game_count:";
    private static final String TAG_FILTER_CACHE_KEY_PREFIX = "user_tag_filter:";
    private static final long COUNT_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지 (더 짧게)
    private static final long TAG_FILTER_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지

    private final StringRedisTemplate redisTemplate;
    @Lazy
    private final UserRepository userRepository;

    public GameCacheService(
            StringRedisTemplate redisTemplate,
            @Lazy UserRepository userRepository
    ) {
        this.redisTemplate = redisTemplate;
        this.userRepository = userRepository;
    }

    /**
     * 필터 조건을 기반으로 캐시 키를 생성합니다.
     *
     * @param filterHash 필터 조건의 해시값
     * @return 캐시 키
     */
    private String getCountCacheKey(String filterHash) {
        return COUNT_CACHE_KEY_PREFIX + filterHash;
    }

    /**
     * 게임 목록의 total count를 캐시에서 조회합니다.
     *
     * @param filterHash 필터 조건의 해시값
     * @return 캐시된 count (없으면 null)
     */
    public Long getCachedCount(String filterHash) {
        if (filterHash == null || filterHash.isEmpty()) return null;

        String key = getCountCacheKey(filterHash);
        String cached = redisTemplate.opsForValue().get(key);

        if (cached != null) {
            try {
                return Long.parseLong(cached);
            } catch (NumberFormatException e) {
                log.warn("캐시된 count 파싱 실패: filterHash={}, cached={}", filterHash, cached);
                redisTemplate.delete(key);
            }
        }

        return null;
    }

    /**
     * 게임 목록의 total count를 캐시에 저장합니다.
     *
     * @param filterHash 필터 조건의 해시값
     * @param count total count
     */
    public void setCachedCount(String filterHash, Long count) {
        if (filterHash == null || filterHash.isEmpty() || count == null) return;

        String key = getCountCacheKey(filterHash);
        try {
            redisTemplate.opsForValue().set(key, String.valueOf(count), COUNT_CACHE_TTL_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("count 캐시 저장 실패: filterHash={}, count={}", filterHash, count, e);
        }
    }

    /**
     * 게임 목록 count 캐시를 무효화합니다.
     * 게임이 추가/삭제되거나 필터 조건에 영향을 주는 데이터가 변경될 때 호출됩니다.
     * SCAN을 사용하여 KEYS 명령의 성능 문제를 방지합니다.
     */
    @SuppressWarnings("deprecation")
    public void invalidateAllCountCache() {
        try {
            // SCAN을 사용하여 game_count:로 시작하는 모든 키 삭제
            String pattern = COUNT_CACHE_KEY_PREFIX + "*";
            Set<String> keys = new java.util.HashSet<>();
            
            // SCAN을 사용하여 패턴에 맞는 키를 찾습니다
            Set<String> scannedKeys = redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<Set<String>>) connection -> {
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
            
            if (scannedKeys != null) {
                keys.addAll(scannedKeys);
            }
            
            if (!keys.isEmpty()) {
                redisTemplate.delete(keys);
                log.debug("전체 count 캐시 무효화: {}건", keys.size());
            }
        } catch (Exception e) {
            log.error("전체 count 캐시 무효화 실패", e);
        }
    }

    // ========== Tag Filter 캐싱 ==========

    /**
     * 사용자의 tag_filter_enabled 설정을 캐시에서 조회합니다.
     * 캐시에 없으면 DB에서 조회하여 캐시에 저장합니다.
     *
     * @param userId 사용자 ID
     * @return tag_filter_enabled (없으면 true, 기본값)
     */
    @Transactional(readOnly = true)
    public Boolean getTagFilterEnabled(Integer userId) {
        if (userId == null) return true;

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        String cached = redisTemplate.opsForValue().get(key);

        if (cached != null) {
            try {
                return Boolean.parseBoolean(cached);
            } catch (Exception e) {
                log.warn("캐시된 tag_filter_enabled 파싱 실패: userId={}, cached={}", userId, cached);
                redisTemplate.delete(key);
            }
        }

        // 캐시에 없으면 DB에서 조회
        Boolean enabled = userRepository.findTagFilterEnabledByUserId(userId).orElse(true);
        
        // 캐시에 저장
        setTagFilterEnabled(userId, enabled);
        
        return enabled;
    }

    /**
     * 사용자의 tag_filter_enabled 설정을 캐시에 저장합니다.
     *
     * @param userId 사용자 ID
     * @param enabled tag_filter_enabled 값
     */
    public void setTagFilterEnabled(Integer userId, Boolean enabled) {
        if (userId == null) return;

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        String value = enabled != null ? String.valueOf(enabled) : "true";

        try {
            redisTemplate.opsForValue().set(key, value, TAG_FILTER_CACHE_TTL_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("tag_filter_enabled 캐시 저장 실패: userId={}, enabled={}", userId, enabled, e);
        }
    }

    /**
     * 사용자의 tag_filter_enabled 캐시를 무효화합니다.
     * 설정이 변경될 때 호출됩니다.
     *
     * @param userId 사용자 ID
     */
    public void invalidateTagFilterEnabled(Integer userId) {
        if (userId == null) return;

        String key = TAG_FILTER_CACHE_KEY_PREFIX + userId;
        try {
            redisTemplate.delete(key);
            log.debug("tag_filter_enabled 캐시 무효화: userId={}", userId);
        } catch (Exception e) {
            log.error("tag_filter_enabled 캐시 무효화 실패: userId={}", userId, e);
        }
    }
}

