package com.gg.application.akinator.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class  AnswerDto {
    private Integer id;
    private String content;
}
