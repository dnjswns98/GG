package com.gg.common.jwt;

import lombok.Getter;

@Getter
public class JwtUserDto {
    private Integer id;
    private Long steamId;
    private String userName;

    public JwtUserDto(Integer id, Long steamId, String userName) {
        this.id = id;
        this.steamId = steamId;
        this.userName = userName;
    }
}
