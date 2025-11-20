package com.gg.application.game.service;

import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.repository.AttributeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly=true)
@RequiredArgsConstructor
public class AttributeService {

    private final AttributeRepository attributeRepository;
    private final GameCacheService gameCacheService;

    public List<AttributeResponseDto> getAttributes(AttributeType type) {
        // 캐시에서 먼저 조회
        List<AttributeResponseDto> cached = gameCacheService.getCachedAttributes(type);
        if (cached != null) {
            return cached;
        }

        // 캐시에 없으면 DB에서 조회
        List<AttributeResponseDto> result = attributeRepository.findByType(type);

        // 캐시에 저장
        gameCacheService.setCachedAttributes(type, result);

        return result;
    }
}
