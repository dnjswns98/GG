package com.gg.application.auth.controller;

import com.gg.application.auth.dto.request.DevLoginRequestDto;
import com.gg.application.auth.dto.request.DevSignupRequestDto;
import com.gg.application.auth.dto.request.RefreshRequestDto;
import com.gg.application.auth.dto.response.DevSignupResponseDto;
import com.gg.application.auth.dto.response.LoginResponseDto;
import com.gg.application.auth.dto.response.ReissueResponseDto;
import com.gg.application.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/reissue")
    public ResponseEntity<ReissueResponseDto> reissue(
            @RequestBody RefreshRequestDto refreshRequestDto
    ){
        return ResponseEntity.ok(authService.reissue(refreshRequestDto));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestBody RefreshRequestDto refreshRequestDto
    ){
        authService.logout(refreshRequestDto);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    @Operation(summary = "개발용 로그인", description = "개발용 steamId로 로그인")
    public ResponseEntity<LoginResponseDto> login(@RequestBody DevLoginRequestDto request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/signup")
    @Operation(summary = "개발용 회원가입", description = "개발용 steamId, userName으로 회원가입")
    public ResponseEntity<DevSignupResponseDto> signup(@RequestBody DevSignupRequestDto req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signup(req));
    }
}
