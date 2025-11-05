package com.gg.application.user.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jetbrains.annotations.NotNull;

@Getter
@NoArgsConstructor
public class UserTagFilterRequestDto {
    @Schema(description = "true면 필터 적용(=on), false면 필터 미적용(=off)", example = "true")
    @NotNull
    private Boolean enabled;
}
