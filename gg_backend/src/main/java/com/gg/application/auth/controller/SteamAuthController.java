package com.gg.application.auth.controller;

import com.gg.application.auth.dto.response.LoginResponseDto;
import com.gg.application.auth.service.SteamAuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

@RestController
@RequestMapping("/api/auth/steam")
@RequiredArgsConstructor
public class SteamAuthController {

    private final SteamAuthService steamAuthService;

    @GetMapping("/login")
    public void redirectToSteam(HttpServletResponse response) throws IOException {
        response.sendRedirect(steamAuthService.buildLoginUrl());
    }

    @GetMapping("/callback")
    public ResponseEntity<LoginResponseDto> callback(HttpServletRequest req) throws Exception {
        return ResponseEntity.ok(steamAuthService.handleCallback(req));
    }
}
