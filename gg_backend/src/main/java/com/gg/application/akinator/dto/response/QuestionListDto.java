package com.gg.application.akinator.dto.response;

import com.gg.application.akinator.entity.Answers;
import com.gg.application.akinator.entity.Questions;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class QuestionListDto {
    private Boolean isLastStep;
    private Questions questions;
    private List<AnswerDto> answer;
    private List<AkinatorResultDto> results;
}

