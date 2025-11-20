package com.gg.application.user.dto.response;


import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@AllArgsConstructor
@Builder
public class UserTagFilterResponseDto {
    @Schema(description = "현재 필터 적용 여부", example = "true")
    private boolean enabled;
}
