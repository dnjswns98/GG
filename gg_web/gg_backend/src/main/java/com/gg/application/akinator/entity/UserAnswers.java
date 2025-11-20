package com.gg.application.akinator.entity;

import com.gg.application.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "user_answers")
public class UserAnswers {

    @EmbeddedId
    private UserAnswersId id;

    @ManyToOne
    @MapsId("userId")
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne
    @MapsId("answerId")
    @JoinColumn(name = "answer_id")
    private Answers answer;

    @Builder
    public UserAnswers(UserAnswersId id, User user, Answers answer) {
        this.id = id;
        this.user = user;
        this.answer = answer;
    }
}
