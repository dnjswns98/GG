package com.gg.application.akinator.dto.request;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class UserAnswerRequestDto {
    private Integer questionId;
    private Integer answerId;
}

