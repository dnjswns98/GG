package com.gg.application.game.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class AttributeResponseDto {

    private Integer attributeId;
    private String attributeName;
}
