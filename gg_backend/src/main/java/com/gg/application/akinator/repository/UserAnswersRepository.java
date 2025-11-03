package com.gg.application.akinator.repository;

import com.gg.application.akinator.entity.UserAnswers;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserAnswersRepository extends CrudRepository<UserAnswers, Integer> {
}
