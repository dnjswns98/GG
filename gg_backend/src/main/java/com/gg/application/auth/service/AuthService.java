package com.gg.application.auth.service;

import com.gg.application.auth.dto.request.DevLoginRequestDto;
import com.gg.application.auth.dto.request.DevSignupRequestDto;
import com.gg.application.auth.dto.request.RefreshRequestDto;
import com.gg.application.auth.dto.response.DevSignupResponseDto;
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
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthRepository authRepository;
    private final UserRepository userRepository;
    private final JwtProvider jwtProvider;

    @Transactional
    public ReissueResponseDto reissue(RefreshRequestDto dto) {
        ReissueProjection user = authRepository.findReissueByUserId(dto.getUserId())
                .orElseThrow(() -> new IllegalArgumentException("유저를 찾을 수 없습니다."));

        if(user.getRefreshToken() == null || !Objects.equals(user.getRefreshToken(), dto.getRefreshToken())){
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
    public DevSignupResponseDto signup(DevSignupRequestDto req) {
        if (req.getSteamId() == null || req.getUserName() == null || req.getUserName().isBlank()) {
            throw new IllegalArgumentException("steamId, userName은 필수입니다.");
        }

        if (userRepository.findBySteamIdAndIsDeletedFalse(req.getSteamId()).isPresent()) {
            throw new IllegalStateException("이미 가입된 사용자입니다.");
        }

        Optional<Users> existing = userRepository.findBySteamId(req.getSteamId());

        Users user;
        boolean reactivated = false;

        if (existing.isPresent()) { // 삭제된 계정이라면 복구
            user = existing.get();
            user.reactivate(req.getUserName());
            reactivated = true;
        } else { // 없는 계정이라면 회원가입
            user = userRepository.save(
                    Users.builder()
                            .steamId(req.getSteamId())
                            .userName(req.getUserName())
                            .build()
            );
        }

        return new DevSignupResponseDto(user.getUserId(), user.getSteamId(), user.getUserName(), reactivated);
    }

    @Transactional
    public LoginResponseDto login(DevLoginRequestDto req) {
        if (req.getSteamId() == null) {
            throw new IllegalArgumentException("steamId는 필수입니다.");
        }

        Users user = userRepository.findBySteamId(req.getSteamId())
                .orElseThrow(() -> new IllegalArgumentException("가입되지 않은 사용자입니다."));

        if(user.isDeleted()){
            throw new IllegalArgumentException("삭제된 계정입니다. delete user");
        }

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
