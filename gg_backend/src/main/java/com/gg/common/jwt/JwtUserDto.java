package com.gg.common.jwt;

import lombok.Getter;

@Getter
public class JwtUserDto {
    private Long id;
    private Long steamId;
    private String userName;

    public JwtUserDto(Long id, Long steamId, String userName) {
        this.id = id;
        this.steamId = steamId;
        this.userName = userName;
    }
}
