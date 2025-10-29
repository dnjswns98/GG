package com.gg.application.akinator.entity;

import com.gg.application.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@Table(name = "user_answers")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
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
}
