package com.gg.common.jwt;

import lombok.Getter;

@Getter
public class JwtUserDto {
    private Long userId;
    private String email;
    private String nickname;

    public JwtUserDto(Long userId, String email, String nickname) {
        this.userId = userId;
        this.email = email;
        this.nickname = nickname;
    }
}
