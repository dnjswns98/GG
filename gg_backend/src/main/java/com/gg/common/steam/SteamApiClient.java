package com.gg.common.steam;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gg.application.user.dto.request.OwnedGameRequestDto;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Component
@RequiredArgsConstructor
public class SteamApiClient {

    @Value("${steam.api.key}")
    private String steamApiKey;

    private static final String BASE_URL = "https://api.steampowered.com";

    private final ObjectMapper objectMapper = new ObjectMapper();

    private RestTemplate restTemplate() {
        var f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout((int) Duration.ofSeconds(5).toMillis());
        f.setReadTimeout((int) Duration.ofSeconds(10).toMillis());
        return new RestTemplate(f);
    }

    public List<OwnedGameRequestDto> getOwnedGames(Integer userId, Long steamId) {
        String url = UriComponentsBuilder
                .fromHttpUrl(BASE_URL)
                .path("/IPlayerService/GetOwnedGames/v0001/")
                .queryParam("key", steamApiKey)
                .queryParam("steamid", steamId)
                .queryParam("format", "json")
                .queryParam("include_played_free_games", 1)
                .build(true)
                .toUriString();

        var rt = restTemplate();
        String raw = rt.getForObject(url, String.class);
        if (raw == null) {
            return Collections.emptyList();
        }

        try {
            JsonNode root = objectMapper.readTree(raw);
            JsonNode responseNode = root.path("response");
            
            // game_count 확인 (Steam API 응답에 포함됨)
            int gameCount = responseNode.has("game_count") ? responseNode.get("game_count").asInt() : -1;
            
            JsonNode gamesNode = responseNode.path("games");
            if (gamesNode.isMissingNode() || !gamesNode.isArray()) {
                return Collections.emptyList();
            }

            List<OwnedGameRequestDto> result = new ArrayList<>();
            for (JsonNode g : gamesNode) {
                Long appid = g.path("appid").asLong();
                int playtime2weeks = g.has("playtime_2weeks") ? g.get("playtime_2weeks").asInt() : 0;
                int playtimeForever = g.has("playtime_forever") ? g.get("playtime_forever").asInt() : 0;

                OwnedGameRequestDto dto = OwnedGameRequestDto.builder()
                        .userId(userId)
                        .gameId(appid)
                        .playtime2weeks(playtime2weeks)
                        .playtimeForever(playtimeForever)
                        .build();

                result.add(dto);
            }
            
            // 경고: game_count와 실제 반환된 게임 수가 다를 경우
            if (gameCount > 0 && result.size() != gameCount) {
                System.err.println(String.format(
                    "[Steam API Warning] userId=%d, steamId=%d: game_count=%d, 실제 반환된 게임 수=%d. Steam API가 일부 게임만 반환했을 수 있습니다.",
                    userId, steamId, gameCount, result.size()
                ));
            }
            
            return result;
        } catch (Exception e) {
            throw new RuntimeException("Steam API 응답 파싱 실패", e);
        }
    }
}
