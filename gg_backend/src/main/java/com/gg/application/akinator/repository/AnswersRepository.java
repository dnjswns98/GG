package com.gg.application.akinator.repository;

import com.gg.application.akinator.entity.Answers;
import org.springframework.data.repository.CrudRepository;

import java.util.List;

public interface AnswersRepository extends CrudRepository<Answers, Integer> {
    List<Answers> findAllByQuestion_Id(Integer id);
    List<Answers> findAllByOrderByQuestion_Id();
}
