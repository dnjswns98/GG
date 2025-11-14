package com.gg.application.game.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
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
    private static final String GAME_DETAIL_CACHE_KEY_PREFIX = "game:detail:";
    private static final String ATTRIBUTES_CACHE_KEY_PREFIX = "attributes:";
    private static final long COUNT_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지 (더 짧게)
    private static final long TAG_FILTER_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지
    private static final long GAME_DETAIL_CACHE_TTL_HOURS = 2; // 2시간 캐시 유지
    private static final long ATTRIBUTES_CACHE_TTL_HOURS = 24; // 24시간 캐시 유지 (속성은 거의 변경되지 않음)

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    @Lazy
    private final UserRepository userRepository;

    public GameCacheService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            @Lazy UserRepository userRepository
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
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

    // ========== Game Detail 캐싱 ==========

    /**
     * 게임 상세 정보를 캐시에서 조회합니다.
     *
     * @param gameId 게임 ID
     * @return 캐시된 게임 상세 정보 (없으면 null)
     */
    public GameDetailResponseDto getCachedGameDetail(Long gameId) {
        if (gameId == null) return null;

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            String cached = redisTemplate.opsForValue().get(key);
            if (cached != null) {
                return objectMapper.readValue(cached, GameDetailResponseDto.class);
            }
        } catch (Exception e) {
            log.warn("게임 상세 정보 캐시 조회 실패: gameId={}", gameId, e);
            redisTemplate.delete(key);
        }
        return null;
    }

    /**
     * 게임 상세 정보를 캐시에 저장합니다.
     *
     * @param gameId 게임 ID
     * @param detail 게임 상세 정보
     */
    public void setCachedGameDetail(Long gameId, GameDetailResponseDto detail) {
        if (gameId == null || detail == null) return;

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            String json = objectMapper.writeValueAsString(detail);
            redisTemplate.opsForValue().set(key, json, GAME_DETAIL_CACHE_TTL_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("게임 상세 정보 캐시 저장 실패: gameId={}", gameId, e);
        }
    }

    /**
     * 게임 상세 정보 캐시를 무효화합니다.
     * 게임 정보가 변경될 때 호출됩니다.
     *
     * @param gameId 게임 ID
     */
    public void invalidateGameDetail(Long gameId) {
        if (gameId == null) return;

        String key = GAME_DETAIL_CACHE_KEY_PREFIX + gameId;
        try {
            redisTemplate.delete(key);
            log.debug("게임 상세 정보 캐시 무효화: gameId={}", gameId);
        } catch (Exception e) {
            log.error("게임 상세 정보 캐시 무효화 실패: gameId={}", gameId, e);
        }
    }

    // ========== Attributes 캐싱 ==========

    /**
     * 속성 목록을 캐시에서 조회합니다.
     *
     * @param type 속성 타입
     * @return 캐시된 속성 목록 (없으면 null)
     */
    public List<AttributeResponseDto> getCachedAttributes(AttributeType type) {
        if (type == null) return null;

        String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
        try {
            String cached = redisTemplate.opsForValue().get(key);
            if (cached != null) {
                return objectMapper.readValue(cached, new TypeReference<List<AttributeResponseDto>>() {});
            }
        } catch (Exception e) {
            log.warn("속성 목록 캐시 조회 실패: type={}", type, e);
            redisTemplate.delete(key);
        }
        return null;
    }

    /**
     * 속성 목록을 캐시에 저장합니다.
     *
     * @param type 속성 타입
     * @param attributes 속성 목록
     */
    public void setCachedAttributes(AttributeType type, List<AttributeResponseDto> attributes) {
        if (type == null || attributes == null) return;

        String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
        try {
            String json = objectMapper.writeValueAsString(attributes);
            redisTemplate.opsForValue().set(key, json, ATTRIBUTES_CACHE_TTL_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("속성 목록 캐시 저장 실패: type={}", type, e);
        }
    }

    /**
     * 속성 목록 캐시를 무효화합니다.
     * 속성이 추가/삭제될 때 호출됩니다.
     *
     * @param type 속성 타입 (null이면 모든 속성 캐시 무효화)
     */
    @SuppressWarnings("deprecation")
    public void invalidateAttributes(AttributeType type) {
        if (type == null) {
            // 모든 속성 타입 캐시 무효화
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
                log.error("속성 목록 캐시 무효화 실패", e);
            }
        } else {
            String key = ATTRIBUTES_CACHE_KEY_PREFIX + type.name();
            try {
                redisTemplate.delete(key);
                log.debug("속성 목록 캐시 무효화: type={}", type);
            } catch (Exception e) {
                log.error("속성 목록 캐시 무효화 실패: type={}", type, e);
            }
        }
    }
}

