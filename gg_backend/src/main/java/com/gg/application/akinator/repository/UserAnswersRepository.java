package com.gg.application.akinator.repository;

import com.gg.application.akinator.entity.UserAnswers;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserAnswersRepository extends CrudRepository<UserAnswers, Integer> {
    List<UserAnswers> findByUser_Id(Integer userId);
}
