package com.gg.application.user.service;

import com.gg.application.auth.repository.AuthRepository;
import com.gg.application.user.entity.Users;
import com.gg.application.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.json.simple.JSONArray;
import org.json.simple.JSONObject;
import org.json.simple.parser.JSONParser;
import org.json.simple.parser.ParseException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final AuthRepository authRepository;

    @Value("${steam.api.key}")
    private String steamApiKey;

    private static final String PLAYER_SUMMARIES_BASE_URL = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/";

    /**
     * 유저가 존재하면 반환 / 삭제된 계정이면 복구 / 없으면 Steam API로 이름 가져와 신규 생성 후 저장
     */
    public Users findOrCreateBySteamId(Long steamId) throws IOException, ParseException {
        // 1) 활성 유저 우선 반환
        Optional<Users> active = userRepository.findBySteamIdAndIsDeletedFalse(steamId);
        if (active.isPresent()) {
            return active.get();
        }

        // 2) 삭제된 계정 조회
        Optional<Users> any = userRepository.findBySteamId(steamId);
        if (any.isPresent()) {
            Users u = any.get();
            if (u.isDeleted()) {
                // 복구 시 닉네임 갱신(원하면 유지도 가능)
                String name = getUserNameFromSteam(steamId);
                u.reactivate(name);
            }
            return u;
        }

        // 3) 신규 생성
        String name = getUserNameFromSteam(steamId);
        return userRepository.save(
                Users.builder()
                        .steamId(steamId)
                        .userName(name)
                        .build()
        );
    }

    /**
     * Steam API에서 유저 이름 가져오기
     */
    @Transactional(readOnly = true)
    public String getUserNameFromSteam(Long steamId) throws IOException, ParseException {
        String urlStr = PLAYER_SUMMARIES_BASE_URL
                + "?key=" + steamApiKey
                + "&steamids=" + steamId;

        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setRequestProperty("Content-type", "application/json");

        boolean ok = conn.getResponseCode() >= 200 && conn.getResponseCode() <= 299;
        String json = read(conn, ok);
        conn.disconnect();

        JSONObject response = (JSONObject) ((JSONObject) new JSONParser().parse(json)).get("response");
        JSONArray players = (JSONArray) response.get("players");

        if (players == null || players.isEmpty()) {
            throw new IllegalStateException("Steam user not found: " + steamId);
        }

        JSONObject player = (JSONObject) players.get(0);
        return String.valueOf(player.get("personaname"));
    }

    private static String read(HttpURLConnection conn, boolean ok) throws IOException {
        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(ok ? conn.getInputStream() : conn.getErrorStream()))) {
            StringBuilder sb = new StringBuilder();
            String line; while ((line = br.readLine()) != null) sb.append(line);
            return sb.toString();
        }
    }

    @Transactional
    public void deleteUser(Long userId) {
        var user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user not found: " + userId));

        if (user.isDeleted()) {
            return; // 이미 삭제 처리된 경우 멱등성 유지
        }

        user.softDelete();
    }
}
