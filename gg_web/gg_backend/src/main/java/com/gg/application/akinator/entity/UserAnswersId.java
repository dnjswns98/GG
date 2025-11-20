package com.gg.application.akinator.entity;

import jakarta.persistence.Embeddable;
import lombok.*;

import java.io.Serializable;

@Embeddable
@EqualsAndHashCode
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserAnswersId implements Serializable {

    private Integer userId;
    private Integer answerId;

    @Builder
    public UserAnswersId(Integer userId, Integer answerId) {
        this.userId = userId;
        this.answerId = answerId;
    }
}
