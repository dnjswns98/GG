package com.gg.application.auth.service;

import com.gg.application.auth.dto.response.LoginResponseDto;
import com.gg.application.user.entity.Users;
import com.gg.application.user.service.UserService;
import com.gg.application.auth.repository.AuthRepository;
import com.gg.common.jwt.JwtProvider;
import com.gg.common.jwt.JwtUserDto;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.servlet.http.HttpServletRequest;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.regex.*;

import org.springframework.web.util.UriComponentsBuilder;

@Service
@RequiredArgsConstructor
public class SteamAuthService {

    private final UserService userService;
    private final AuthRepository authRepository;
    private final JwtProvider jwtProvider;

    private final String STEAM_OPENID_URL = "https://steamcommunity.com/openid/login";

    public String buildLoginUrl() {
        return UriComponentsBuilder.fromHttpUrl(STEAM_OPENID_URL)
                .queryParam("openid.ns", "http://specs.openid.net/auth/2.0")
                .queryParam("openid.mode", "checkid_setup")
                .queryParam("openid.claimed_id", "http://specs.openid.net/auth/2.0/identifier_select")
                .queryParam("openid.identity", "http://specs.openid.net/auth/2.0/identifier_select")
                .queryParam("openid.return_to", "http://localhost:8080/api/auth/steam/callback")
                .queryParam("openid.realm", "http://localhost:8080")
//                .queryParam("openid.return_to", "http://goodgamefinder.xyz/api/auth/steam/callback")
//                .queryParam("openid.realm", "http://goodgamefinder.xyz")
                .toUriString();
    }

    @Transactional
    public void handleCallback(HttpServletRequest req, HttpServletResponse res) throws Exception {
        Map<String, String[]> params = req.getParameterMap();

        String claimedId = first(params, "openid.claimed_id"); // https://steamcommunity.com/openid/id/7656119...
        Long steamId = extractSteamId(claimedId);

        // 유저 조회/생성 (이름은 Steam API로 조회)
        Users user = userService.findOrCreateBySteamId(steamId);

        // JWT 발급
        JwtUserDto jwtUser = new JwtUserDto(user.getUserId(), user.getSteamId(), user.getUserName());
        String access = jwtProvider.generateToken(jwtUser);
        String refresh = jwtProvider.generateRefreshToken(jwtUser);

        authRepository.updateRefreshToken(user.getUserId(), refresh);

        ResponseCookie atCookie = ResponseCookie.from("at", access)
                .httpOnly(false)
                .secure(false)                                       // HTTPS에서만 전송할지 여부;
                .sameSite("Lax")                                     // 크로스사이트 전송 제어: 기본은 Lax(대부분의 CSRF 시나리오에서 자동전송 차단)
                .path("/")
                .maxAge(Duration.ofMinutes(30))
                .build();

        ResponseCookie rtCookie = ResponseCookie.from("rt", refresh)
                .httpOnly(false)
                .secure(false)
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofDays(14))
                .build();

        res.addHeader("Set-Cookie", atCookie.toString());
        res.addHeader("Set-Cookie", rtCookie.toString());

        // URL에 아무 것도 싣지 않고 콜백 페이지로 이동
        res.sendRedirect("http://localhost:5173/");
    }

    private static String first(Map<String,String[]> map, String key) {
        String[] v = map.get(key);
        return (v != null && v.length > 0) ? v[0] : null;
    }

    private static Long extractSteamId(String claimed) {
        Matcher m = Pattern.compile(".*/id/(\\d{17})$").matcher(claimed);
        if (!m.find()) throw new IllegalArgumentException("Invalid Steam claimed_id: " + claimed);
        return Long.parseLong(m.group(1));
    }
}
