package com.gg.application.akinator.service;

import com.gg.application.akinator.dto.AnswerType;
import com.gg.application.akinator.dto.GameCriteria;
import com.gg.application.akinator.dto.UserPreferences;
import com.gg.application.akinator.dto.request.UserAnswerRequestDto;
import com.gg.application.akinator.dto.response.AkinatorResultDto;
import com.gg.application.akinator.dto.response.AnswerDto;
import com.gg.application.akinator.dto.response.QuestionDto;
import com.gg.application.akinator.entity.Answers;
import com.gg.application.akinator.entity.Questions;
import com.gg.application.akinator.entity.UserAnswers;
import com.gg.application.akinator.entity.UserAnswersId;
import com.gg.application.akinator.repository.AnswersRepository;
import com.gg.application.akinator.repository.QuestionsRepository;
import com.gg.application.akinator.repository.UserAnswersRepository;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AkinatorService {

    @Autowired
    private CacheManager cacheManager;

    @PersistenceContext
    private EntityManager entityManager;

    private final QuestionsRepository questionsRepository;
    private final AnswersRepository answersRepository;
    private final UserAnswersRepository userAnswersRepository;
    private final GameRepository gameRepository;

    /**
     * 사용자가 API 호출 시 모든 질문과 선택지 리스트를 한 번에 리턴
     *
     * @param userId 유저 ID 값
     * @return 모든 질문과 선택지들이 담긴 QuestionDto 리스트
     */
    public List<QuestionDto> getQuestions(Integer userId) {
        //0. 이전 응답 정보 정리 (새로운 질문 시작 시)
        userAnswersRepository.deleteAllByUser_UserId(userId);
        
        //1. 질문, 선택지 조회
        List<Questions> allQuestions = questionsRepository.findAllByOrderById();
        List<Answers> allAnswers = answersRepository.findAllByOrderByQuestion_Id();

        //2. 질문별로 답변을 그룹화
        Map<Integer, List<AnswerDto>> answersByQuestionId = allAnswers.stream()
                .collect(Collectors.groupingBy(
                        answer -> answer.getQuestion().getId(),
                        Collectors.mapping(
                                answer -> AnswerDto.builder()
                                        .id(answer.getId())
                                        .content(answer.getContent())
                                        .build(),
                                Collectors.toList()
                        )
                ));

        //3. 질문과 답변을 함께 QuestionDto로 변환
        return allQuestions.stream()
                .map(question -> QuestionDto.builder()
                        .id(question.getId())
                        .content(question.getContent())
                        .answers(answersByQuestionId.getOrDefault(question.getId(), Collections.emptyList()))
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * 사용자 응답들을 저장하고 결과를 리턴
     *
     * @param userId   사용자 ID 값
     * @param answers  사용자가 선택한 질문-답변 리스트
     * @return 아키네이터 결과
     */
    public AkinatorResultDto saveUserAnswers(Integer userId, List<UserAnswerRequestDto> answers) {
        // 1. 유효성 검사
        if (answers == null || answers.isEmpty()) {
            throw new RuntimeException("답변 리스트가 비어있습니다.");
        }
        
        // 2. 모든 답변을 DB에 저장
        for (UserAnswerRequestDto answerDto : answers) {
            if (answerDto.getQuestionId() == null || answerDto.getAnswerId() == null) {
                throw new RuntimeException("questionId, answerId가 비었음");
            }
            
            UserAnswersId userAnswersId = UserAnswersId.builder()
                    .answerId(answerDto.getAnswerId())
                    .userId(userId)
                    .build();

            User user = entityManager.getReference(User.class, userId);
            Answers answer = entityManager.getReference(Answers.class, answerDto.getAnswerId());

            UserAnswers userAnswers = UserAnswers.builder()
                    .id(userAnswersId)
                    .user(user)
                    .answer(answer)
                    .build();

            userAnswersRepository.save(userAnswers);
        }

        // 3. 결과 계산 및 반환
        return akinatorResult(userId);
    }

    /**
     * 아키네이터 결과
     *
     * @param userId 사용자의 ID 값
     * @return 사용자가 선택했던 답변들을 통해 추천 게임을 담은 리스트 반환
     *
     */
    private AkinatorResultDto akinatorResult(Integer userId) {
        long start = System.currentTimeMillis();
        log.debug("start time : {}", start);
        AkinatorResultDto.AkinatorResultDtoBuilder akinatorResultDto = AkinatorResultDto.builder();
        try {
            List<UserAnswers> userAnswers = userAnswersRepository.findAllByUser_UserId(userId);
            Set<String> selectedGenres = new HashSet<>();
            Set<String> selectedTags = new HashSet<>();
            UserPreferences.UserPreferencesBuilder userPreferencesBuilder = UserPreferences.builder();

            for (UserAnswers ua : userAnswers) {
                AnswerType answerType = AnswerType.fromAnswerId(ua.getAnswer().getId());

                // 사용자가 선택한 게임의 장르와 태그를 담음
                if (answerType.isGameSelection()) {
                    selectedGenres.addAll(answerType.getGenres());
                    selectedTags.addAll(answerType.getTags());
                }

                if (answerType.getPreferenceSetter() != null) {
                    answerType.getPreferenceSetter().accept(userPreferencesBuilder);
                }
            }

            UserPreferences userPreferences = userPreferencesBuilder.build();

            // 동적 필터 쿼리로 최적 게임 조회
            Optional<GameCriteria> bestGame = gameRepository.findBestGameByPreferences(
                    new ArrayList<>(selectedGenres),
                    new ArrayList<>(selectedTags),
                    userPreferences
            );

            if (bestGame.isPresent()) {
                GameCriteria topGame = bestGame.get();
                return akinatorResultDto
                        .gameId(topGame.getId())
                        .gameName(topGame.getGameName())
                        .gamePrice(topGame.getGameInitialPrice())
                        .headerImage(topGame.getHeaderImage())
                        .build();
            }
            return akinatorResultDto.build();
        } finally {
            long endTime = System.currentTimeMillis();
            log.debug("timeDiff  : {} 초", (endTime - start) / 1000.0);
        }
    }
}