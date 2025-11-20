package com.gg.application.review.entity;

import com.gg.application.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "review_helpfuls")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ReviewHelpful {

    @EmbeddedId
    private ReviewHelpfulId id;

    @MapsId("reviewId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "review_id", nullable = false)
    private Review review;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
}
