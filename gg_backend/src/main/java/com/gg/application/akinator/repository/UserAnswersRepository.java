package com.gg.application.akinator.repository;

import com.gg.application.akinator.entity.UserAnswers;
import com.gg.application.akinator.entity.UserAnswersId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface UserAnswersRepository extends JpaRepository<UserAnswers, UserAnswersId> {
    List<UserAnswers> findByUser_UserId(Integer userId);

    @Transactional
    void deleteAllByUser_UserId(Integer userId);
}
