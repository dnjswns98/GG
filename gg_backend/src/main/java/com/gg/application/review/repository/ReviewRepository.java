package com.gg.application.review.repository;

import com.gg.application.review.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Integer>, ReviewRepositoryCustom {

    boolean existsByUser_UserIdAndGame_Id(Integer userId, Long gameId);

    Optional<Review> findByIdAndUser_UserId(Integer reviewId, Integer userId);

    Optional<Review> findByUser_UserIdAndGame_Id(Integer userId, Long gameId);

    Page<Review> findByUser_UserId(Integer userId, Pageable pageable);

    Long countByUser_UserId(Integer userId);
}
