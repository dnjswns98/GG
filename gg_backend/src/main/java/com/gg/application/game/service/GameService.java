package com.gg.application.game.service;

import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.repository.GameRepository;
import com.gg.common.exception.NotFoundException;
import com.querydsl.core.Tuple;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.gg.application.game.entity.QAttribute.attribute;

@Service
@Transactional
@RequiredArgsConstructor
public class GameService {

    private final GameRepository gameRepository;

    public GameDetailResponseDto getGameDetail(long gameId) {
        GameDetailResponseDto dto = gameRepository.findGameBase(gameId)
                .orElseThrow(() -> new NotFoundException("게임을 찾을 수 없습니다."));

        List<Tuple> attrs = gameRepository.findAttributes(gameId);
        Map<String, List<String>> byType = groupByType(attrs);

        // DTO 새로 생성 (모든 필드 + attributes 채워서)
        return new GameDetailResponseDto(
                dto.getGameId(), dto.getGameName(), dto.getReleaseDate(),
                dto.getGameInitialPrice(), dto.getGameDiscount(), dto.getGameFinalPrice(),
                dto.getGameDescription(), dto.getPositive(), dto.getNegative(),
                dto.getIsWindow(), dto.getIsMac(), dto.getIsLinux(),
                dto.getAveragePlaytime2weeks(), dto.getAveragePlaytimeForever(),
                dto.getPeakCcu(), dto.getRating(), dto.getLikeCount(),
                byType.getOrDefault("developer", List.of()),
                byType.getOrDefault("publisher", List.of()),
                byType.getOrDefault("genre", List.of()),
                byType.getOrDefault("tag", List.of()),
                byType.getOrDefault("category", List.of()),
                byType.getOrDefault("language", List.of())
        );
    }

    private Map<String, List<String>> groupByType(List<Tuple> rows) {
        Map<String, List<String>> map = new HashMap<>();
        for (Tuple t : rows) {
            AttributeType typeEnum = t.get(attribute.type); // Enum 꺼내기
            String type = typeEnum.name();
            String name = t.get(attribute.name);
            map.computeIfAbsent(type, k -> new ArrayList<>()).add(name);
        }
        return map;
    }
}
