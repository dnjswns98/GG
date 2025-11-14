package com.gg.application.akinator.dto.response;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class QuestionDto {
    private Integer id;
    private String content;
    private List<AnswerDto> answers;
}

