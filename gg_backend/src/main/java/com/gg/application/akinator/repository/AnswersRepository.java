package com.gg.application.akinator.repository;

import com.gg.application.akinator.entity.Answers;
import org.springframework.data.repository.CrudRepository;

public interface AnswersRepository extends CrudRepository<Answers, Integer> {
}
