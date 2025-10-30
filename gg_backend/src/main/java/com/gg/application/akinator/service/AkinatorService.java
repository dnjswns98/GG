package com.gg.application.akinator.service;

import com.gg.application.akinator.dto.response.QuestionListDto;
import com.gg.application.akinator.entity.Answers;
import com.gg.application.akinator.entity.Questions;
import com.gg.application.akinator.entity.UserAnswers;
import com.gg.application.akinator.repository.AnswersRepository;
import com.gg.application.akinator.repository.QuestionsRepository;
import com.gg.application.akinator.repository.UserAnswersRepository;
import com.gg.application.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AkinatorService {

    private final QuestionsRepository questionsRepository;
    private final AnswersRepository answersRepository;
    private final UserAnswersRepository userAnswersRepository;

    /**
     * 사용자가 API 호출 시 질문, 선택지 리스트를 리턴
     *
     */
    public QuestionListDto getQuestions(int sequence) {

        Questions questions = questionsRepository.findById(sequence).orElseThrow(() -> new RuntimeException("존재하지 않는 질문번호 입니다."));

        List<Answers> answersList = answersRepository.findAllByQuestion_Id(sequence);
        if(answersList.isEmpty()) throw new RuntimeException("선택지를 생성할 수 없습니다.");

        List<String> answerContents = answersList.stream()
                .map(Answers::getContent)
                .collect(Collectors.toList());

        return QuestionListDto.builder()
                .answer(answerContents)
                .questions(questions)
                .build();
    }

    /**
     * 사용자 응답을 저장 , 결과 리턴
     *
     */
    public UserAnswers saveUserAnswer(UserAnswers userAnswers) {
        return userAnswersRepository.save(userAnswers) ;
    }
}
