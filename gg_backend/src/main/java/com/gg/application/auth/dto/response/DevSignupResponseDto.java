package com.gg.application.auth.dto.response;

public record DevSignupResponseDto(
        Long userId,
        Long steamId,
        String userName,
        boolean reactivated
) {}
