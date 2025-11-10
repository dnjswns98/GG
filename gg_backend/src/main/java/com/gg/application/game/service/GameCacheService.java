package com.gg.application.game.service;

import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * 게임 평점(Rating) 캐시 서비스
 * Redis를 사용하여 게임 평점을 캐싱하고 관리합니다.
 */
@Service
public class GameCacheService {

    private static final Logger log = LoggerFactory.getLogger(GameCacheService.class);
    private static final String CACHE_KEY_PREFIX = "game_rating:";
    private static final String COUNT_CACHE_KEY_PREFIX = "game_count:";
    private static final String TAG_FILTER_CACHE_KEY_PREFIX = "user_tag_filter:";
    private static final long CACHE_TTL_HOURS = 24; // 24시간 캐시 유지
    private static final long COUNT_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지 (더 짧게)
    private static final long TAG_FILTER_CACHE_TTL_HOURS = 1; // 1시간 캐시 유지

    private final StringRedisTemplate redisTemplate;
    private final GameRepository gameRepository;
    @Lazy
    private final UserRepository userRepository;

    public GameCacheService(
            StringRedisTemplate redisTemplate,
            @Lazy GameRepository gameRepository,
            @Lazy UserRepository userRepository
    ) {
        this.redisTemplate = redisTemplate;
        this.gameRepository = gameRepository;
        this.userRepository = userRepository;
    }

    /**
     * 게임 평점을 캐시에서 조회합니다.
     * 캐시에 없으면 DB에서 조회하여 캐시에 저장합니다.
     *
     * @param gameId 게임 ID
     * @return 평점 (없으면 null)
     */
    @Transactional(readOnly = true)
    public Float getRating(Long gameId) {
        if (gameId == null) return null;

        String key = CACHE_KEY_PREFIX + gameId;
        String cached = redisTemplate.opsForValue().get(key);

        if (cached != null) {
            try {
                return Float.parseFloat(cached);
            } catch (NumberFormatException e) {
                log.warn("캐시된 평점 파싱 실패: gameId={}, cached={}", gameId, cached);
                // 캐시가 손상되었으므로 삭제하고 DB에서 조회
                redisTemplate.delete(key);
            }
        }

        // 캐시에 없으면 DB에서 조회
        Float rating = gameRepository.findAvgRatingByGameId(gameId);
        if (rating != null) {
            // 캐시에 저장
            setRating(gameId, rating);
        } else {
            // 평점이 없으면 0.0으로 캐시 (빈번한 DB 조회 방지)
            setRating(gameId, 0.0f);
        }

        return rating != null ? rating : 0.0f;
    }

    /**
     * 여러 게임의 평점을 일괄 조회합니다.
     *
     * @param gameIds 게임 ID 목록
     * @return 게임 ID를 키로 하는 평점 맵
     */
    @Transactional(readOnly = true)
    public Map<Long, Float> getRatings(List<Long> gameIds) {
        Map<Long, Float> result = new HashMap<>();

        if (gameIds == null || gameIds.isEmpty()) {
            return result;
        }

        // Redis에서 일괄 조회
        List<String> keys = gameIds.stream()
                .map(id -> CACHE_KEY_PREFIX + id)
                .toList();

        List<String> cachedValues = redisTemplate.opsForValue().multiGet(keys);

        // 캐시에 없는 게임 ID 수집
        List<Long> missingIds = new java.util.ArrayList<>();

        for (int i = 0; i < gameIds.size(); i++) {
            Long gameId = gameIds.get(i);
            String cached = cachedValues != null && i < cachedValues.size() ? cachedValues.get(i) : null;

            if (cached != null) {
                try {
                    result.put(gameId, Float.parseFloat(cached));
                } catch (NumberFormatException e) {
                    log.warn("캐시된 평점 파싱 실패: gameId={}, cached={}", gameId, cached);
                    missingIds.add(gameId);
                }
            } else {
                missingIds.add(gameId);
            }
        }

        // 캐시에 없는 게임들은 DB에서 일괄 조회
        if (!missingIds.isEmpty()) {
            // 배치 단위로 일괄 조회 (IN 절 제한 고려)
            int dbBatchSize = 1000;
            for (int i = 0; i < missingIds.size(); i += dbBatchSize) {
                int end = Math.min(i + dbBatchSize, missingIds.size());
                List<Long> dbBatch = missingIds.subList(i, end);
                
                // DB에서 일괄 조회
                List<Object[]> ratings = gameRepository.findAvgRatingsByGameIds(dbBatch);
                Map<Long, Float> dbRatings = new HashMap<>();
                
                for (Object[] row : ratings) {
                    Long gameId = ((Number) row[0]).longValue();
                    Float rating = row[1] != null ? ((Number) row[1]).floatValue() : 0.0f;
                    dbRatings.put(gameId, rating);
                }
                
                // 결과에 추가 및 배치 단위로 Redis에 일괄 저장
                Map<Long, Float> batchToCache = new HashMap<>();
                for (Long gameId : dbBatch) {
                    Float rating = dbRatings.getOrDefault(gameId, 0.0f);
                    result.put(gameId, rating);
                    batchToCache.put(gameId, rating);
                }
                setRatingsBatch(batchToCache);
            }
        }

        return result;
    }

    /**
     * 게임 평점을 캐시에 저장합니다.
     *
     * @param gameId 게임 ID
     * @param rating 평점
     */
    public void setRating(Long gameId, Float rating) {
        if (gameId == null) return;

        String key = CACHE_KEY_PREFIX + gameId;
        String value = rating != null ? String.valueOf(rating) : "0.0";

        try {
            redisTemplate.opsForValue().set(key, value, CACHE_TTL_HOURS, TimeUnit.HOURS);
        } catch (Exception e) {
            log.error("평점 캐시 저장 실패: gameId={}, rating={}", gameId, rating, e);
        }
    }

    /**
     * 게임 평점 캐시를 무효화합니다.
     * 리뷰가 생성/수정/삭제될 때 호출됩니다.
     *
     * @param gameId 게임 ID
     */
    public void invalidateRating(Long gameId) {
        if (gameId == null) return;

        String key = CACHE_KEY_PREFIX + gameId;
        try {
            redisTemplate.delete(key);
            log.debug("평점 캐시 무효화: gameId={}", gameId);
        } catch (Exception e) {
            log.error("평점 캐시 무효화 실패: gameId={}", gameId, e);
        }
    }

    /**
     * 여러 게임의 평점 캐시를 일괄 무효화합니다.
     *
     * @param gameIds 게임 ID 목록
     */
    public void invalidateRatings(List<Long> gameIds) {
        if (gameIds == null || gameIds.isEmpty()) return;

        List<String> keys = gameIds.stream()
                .map(id -> CACHE_KEY_PREFIX + id)
                .toList();

        try {
            redisTemplate.delete(keys);
            log.debug("평점 캐시 일괄 무효화: count={}", gameIds.size());
        } catch (Exception e) {
            log.error("평점 캐시 일괄 무효화 실패: count={}", gameIds.size(), e);
        }
    }

    /**
     * 게임 평점을 재계산하여 캐시에 저장합니다.
     * 리뷰가 생성/수정/삭제될 때 호출됩니다.
     *
     * @param gameId 게임 ID
     */
    @Transactional(readOnly = true)
    public void refreshRating(Long gameId) {
        if (gameId == null) return;

        Float rating = gameRepository.findAvgRatingByGameId(gameId);
        setRating(gameId, rating != null ? rating : 0.0f);
        log.debug("평점 캐시 갱신: gameId={}, rating={}", gameId, rating);
    }

    /**
     * 여러 게임의 평점을 Redis에 일괄 저장합니다.
     * Redis Pipeline을 사용하여 네트워크 왕복을 최소화합니다.
     *
     * @param ratings 게임 ID를 키로 하는 평점 맵
     */
    public void setRatingsBatch(Map<Long, Float> ratings) {
        if (ratings == null || ratings.isEmpty()) return;

        try {
            // Redis Pipeline을 사용하여 일괄 저장
            // StringRedisTemplate의 executePipelined는 내부적으로 Pipeline을 사용하여 네트워크 왕복을 최소화
            redisTemplate.executePipelined((org.springframework.data.redis.core.RedisCallback<Object>) connection -> {
                for (Map.Entry<Long, Float> entry : ratings.entrySet()) {
                    String key = CACHE_KEY_PREFIX + entry.getKey();
                    String value = entry.getValue() != null ? String.valueOf(entry.getValue()) : "0.0";
                    
                    // StringRedisTemplate을 사용하므로 문자열로 저장
                    byte[] keyBytes = key.getBytes(StandardCharsets.UTF_8);
                    byte[] valueBytes = value.getBytes(StandardCharsets.UTF_8);
                    
                    // setEx를 사용하여 TTL과 함께 저장
                    // deprecated이지만 Pipeline 내에서는 이 방법이 가장 효율적
                    @SuppressWarnings("deprecation")
                    org.springframework.data.redis.connection.RedisConnection redisConn = 
                            (org.springframework.data.redis.connection.RedisConnection) connection;
                    redisConn.setEx(keyBytes, CACHE_TTL_HOURS * 3600, valueBytes);
                }
                return null;
            });
        } catch (Exception e) {
            log.error("평점 일괄 캐시 저장 실패: count={}", ratings.size(), e);
            // Pipeline 실패 시 개별 저장으로 폴백
            for (Map.Entry<Long, Float> entry : ratings.entrySet()) {
                setRating(entry.getKey(), entry.getValue());
            }
        }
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

