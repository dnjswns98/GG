package com.gg.application.akinator.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class AkinatorAnswer {

    private String questionId;
    private List<Integer> answerId;

}
