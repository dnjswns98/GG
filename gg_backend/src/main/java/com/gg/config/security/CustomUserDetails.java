package com.gg.config.security;

import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import com.gg.application.auth.repository.AuthRepository.LoginProjection;

import java.util.Collection;
import java.util.Collections;

@Getter
public class CustomUserDetails implements UserDetails {

    private final Integer userId;
    private final Long steamId;
    private final String userName;
    private final boolean tagFilterEnabled;

    public CustomUserDetails(Integer userId, Long steamId, String userName, boolean tagFilterEnabled) {
        this.userId = userId;
        this.steamId = steamId;
        this.userName = userName;
        this.tagFilterEnabled = tagFilterEnabled;
    }

    public static CustomUserDetails fromLoginProjection(LoginProjection p) {
        return new CustomUserDetails(p.getUserId(), p.getSteamId(), p.getUserName(), Boolean.TRUE.equals(p.getTagFilterEnabled()));
    }

    public static CustomUserDetails fromJwtClaims(Integer userId, Long steamId, String userName, Boolean tagFilterEnabled) {
        return new CustomUserDetails(userId, steamId, userName, Boolean.TRUE.equals(tagFilterEnabled));
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        // ROLE 접두사 붙이기 (Spring Security 표준)
        return Collections.singleton(() -> "ROLE_USER");
    }

    // 비밀번호 인증을 사용하지 않기 때문에 null 반환
    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return String.valueOf(userId);
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

}
