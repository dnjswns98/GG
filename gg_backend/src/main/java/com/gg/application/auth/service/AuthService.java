package com.gg.application.auth.service;

import com.gg.application.auth.dto.request.DevLoginRequestDto;
import com.gg.application.auth.dto.request.DevSignupRequestDto;
import com.gg.application.auth.dto.request.RefreshRequestDto;
import com.gg.application.auth.dto.response.LoginResponseDto;
import com.gg.application.auth.dto.response.ReissueResponseDto;
import com.gg.application.auth.repository.AuthRepository;
import com.gg.application.auth.repository.AuthRepository.ReissueProjection;
import com.gg.application.user.entity.Users;
import com.gg.application.user.repository.UserRepository;
import com.gg.common.jwt.JwtProvider;
import com.gg.common.jwt.JwtUserDto;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthRepository authRepository;
    private final UserRepository userRepository;
    private final JwtProvider jwtProvider;

    public ReissueResponseDto reissue(RefreshRequestDto dto) {
        ReissueProjection user = authRepository.findReissueByUserId(dto.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("유저를 찾을 수 없습니다."));

        if(user.getRefreshToken() == null || Objects.equals(user.getRefreshToken(), dto.getRefreshToken())){
            throw new IllegalArgumentException("유효하지 않은 refreshToken");
        }

        JwtUserDto jwtUserDto = new JwtUserDto(user.getUserId(), user.getSteamId(), user.getUserName());
        String accessToken = jwtProvider.generateToken(jwtUserDto);
        String refreshToken = jwtProvider.generateRefreshToken(jwtUserDto);

        authRepository.updateRefreshToken(user.getUserId(), refreshToken);

        return new ReissueResponseDto(accessToken, refreshToken);
    }

    public void logout(RefreshRequestDto dto) {
        authRepository.clearRefreshTokenByUserId(dto.getUserId());
    }

    @Transactional
    public LoginResponseDto signup(DevSignupRequestDto req) {
        if (req.getSteamId() == null || req.getUserName() == null || req.getUserName().isBlank()) {
            throw new IllegalArgumentException("steamId, userName은 필수입니다.");
        }

        userRepository.findBySteamId(req.getSteamId()).ifPresent(u -> {
            throw new IllegalStateException("이미 가입된 사용자입니다.");
        });

        Users user = userRepository.save(
                Users.builder()
                        .steamId(req.getSteamId())
                        .userName(req.getUserName())
                        .build()
        );

        return issueTokens(user);
    }

    @Transactional
    public LoginResponseDto login(DevLoginRequestDto req) {
        if (req.getSteamId() == null) {
            throw new IllegalArgumentException("steamId는 필수입니다.");
        }

        Users user = userRepository.findBySteamId(req.getSteamId())
                .orElseThrow(() -> new IllegalArgumentException("가입되지 않은 사용자입니다. 먼저 /signup 호출"));

        return issueTokens(user);
    }

    /**
     * Access/Refresh 발급 + Refresh 저장
     */
    private LoginResponseDto issueTokens(Users user) {
        JwtUserDto principal = new JwtUserDto(user.getUserId(), user.getSteamId(), user.getUserName());
        String access  = jwtProvider.generateToken(principal);
        String refresh = jwtProvider.generateRefreshToken(principal);

        authRepository.updateRefreshToken(user.getUserId(), refresh);

        return LoginResponseDto.builder()
                .userId(user.getUserId())
                .steamId(user.getSteamId())
                .userName(user.getUserName())
                .accessToken(access)
                .refreshToken(refresh)
                .build();
    }
}
