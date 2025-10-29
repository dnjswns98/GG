package com.gg.application.akinator.dto.response;

import com.gg.application.akinator.entity.Answers;
import com.gg.application.akinator.entity.Questions;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class QuestionListDto {
    Questions questions;
    Answers answer;
}
