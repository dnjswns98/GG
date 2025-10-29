package com.gg.application.auth.dto.response;

public record DevSignupResponseDto(
        Integer userId,
        Long steamId,
        String userName,
        boolean reactivated
) {}
