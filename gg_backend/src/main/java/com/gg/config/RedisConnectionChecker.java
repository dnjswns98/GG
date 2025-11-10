package com.gg.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Redis 연결 상태를 애플리케이션 시작 시 한 번만 확인합니다.
 */
@Component
public class RedisConnectionChecker implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(RedisConnectionChecker.class);
    private static volatile boolean redisAvailable = false;

    private final StringRedisTemplate redisTemplate;

    public RedisConnectionChecker(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            redisTemplate.getConnectionFactory().getConnection().ping();
            redisAvailable = true;
            log.info("✅ Redis 연결 확인 완료");
        } catch (Exception e) {
            redisAvailable = false;
            log.warn("⚠️ Redis 연결 확인 실패: {}. Redis 기능이 제한될 수 있습니다.", e.getMessage());
        }
    }

    /**
     * Redis 연결 상태를 확인합니다.
     * @return Redis 연결 가능 여부
     */
    public static boolean isRedisAvailable() {
        return redisAvailable;
    }
}

