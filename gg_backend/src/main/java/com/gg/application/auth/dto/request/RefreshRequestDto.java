package com.gg.application.auth.dto.request;

import lombok.Getter;

@Getter
public class RefreshRequestDto {
    private Integer userId;
    private String refreshToken;
}
