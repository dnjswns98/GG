package com.gg.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

@Configuration
@EnableAsync
public class AsyncConfig {

    @Bean(name = "steamSyncExecutor")
    public Executor steamSyncExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();

        // 기본 스레드 개수 (항상 유지되는 최소 스레드 수)
        executor.setCorePoolSize(4);

        // 동시에 처리할 수 있는 최대 스레드 개수
        executor.setMaxPoolSize(8);

        // 대기열에 쌓을 수 있는 작업 개수
        executor.setQueueCapacity(200);

        // 생성되는 스레드 이름 접두사
        executor.setThreadNamePrefix("SteamSync-");

        // 스레드풀 초기화
        executor.initialize();

        return executor;
    }
}
