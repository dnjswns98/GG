package com.gg.application.auth.dto.response;

import lombok.*;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponseDto {
    private Long userId;
    private Long steamId;
    private String userName;
    private String accessToken;
    private String refreshToken;
}