package com.gg.application.auth.dto.request;

import lombok.Getter;

@Getter
public class DevSignupRequestDto {
    private Long steamId;
    private String userName;
}