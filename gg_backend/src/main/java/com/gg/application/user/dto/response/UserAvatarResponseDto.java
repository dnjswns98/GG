package com.gg.application.user.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@AllArgsConstructor
@Builder
public class UserAvatarResponseDto {
    @Schema(description = "유저 프로필 사진")
    private String avatarUrl;
}
