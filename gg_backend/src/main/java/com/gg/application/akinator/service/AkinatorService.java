package com.gg.application.akinator.service;

import com.gg.application.akinator.dto.response.AkinatorResultDto;
import com.gg.application.akinator.dto.response.AnswerDto;
import com.gg.application.akinator.dto.response.QuestionListDto;
import com.gg.application.akinator.entity.Answers;
import com.gg.application.akinator.entity.Questions;
import com.gg.application.akinator.entity.UserAnswers;
import com.gg.application.akinator.entity.UserAnswersId;
import com.gg.application.akinator.repository.AnswersRepository;
import com.gg.application.akinator.repository.QuestionsRepository;
import com.gg.application.akinator.repository.UserAnswersRepository;
import com.gg.application.user.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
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

    /**
     * 사용자가 API 호출 시 질문, 선택지 리스트를 리턴
     *
     * @param userId 유저 ID 값
     * @return 해당 질문과 선택지들이 담긴 QuestionListDto 객체를 반환
     */
    public QuestionListDto getQuestions(Integer userId) {

        //0. 사용자 단계를 조회
        Integer sequence = getCache(userId);
        if (sequence == null) sequence = 0;

        //1. 만약 마지막 단계라면 결과를 보냄
        if (sequence == 10) {
            List<AkinatorResultDto> results = akinatorResult(userId);
            return QuestionListDto.builder()
                    .isLastStep(true)
                    .results(results)
                    .build();
        }
        
        //2. 질문 조회
        Questions questions = questionsRepository.findById(sequence).orElseThrow(() -> new RuntimeException("존재하지 않는 질문번호 입니다."));

        //3. 선택지 조회
        List<Answers> answersList = answersRepository.findAllByQuestion_Id(sequence);
        if (answersList.isEmpty()) throw new RuntimeException("선택지를 생성할 수 없습니다.");

        //4. 객체 생성 후 리턴
        List<AnswerDto> answers = answersList.stream()
                .map(answer -> AnswerDto.builder()
                        .id(answer.getId())
                        .content(answer.getContent())
                        .build())
                .collect(Collectors.toList());

        return QuestionListDto.builder()
                .isLastStep(false)
                .answer(answers)
                .questions(questions)
                .build();
    }

    /**
     * 사용자 응답을 저장 , 결과 리턴
     *
     * @param userId   사용자 ID 값
     * @param answerId 사용자가 선택한 답변의 id값
     */
    public void saveUserAnswer(Integer userId, Integer answerId) {
        UserAnswersId userAnswersId = UserAnswersId.builder()
                .answerId(answerId)
                .userId(userId).build();

        User user = entityManager.getReference(User.class, userId);
        Answers answer = entityManager.getReference(Answers.class, answerId);

        UserAnswers userAnswers = UserAnswers.builder()
                .id(userAnswersId)
                .user(user)
                .answer(answer)
                .build();

        userAnswersRepository.save(userAnswers);
    }

    /**
     * @param userId 유저 ID 값
     * @return 유저의 질문 진행도 (1~10)
     * */
    private Integer getCache(Integer userId) {
        Cache cache = cacheManager.getCache("questions");
        String key = "akinator" + userId;
        if (cache == null) throw new NullPointerException("캐시가 비었어요");
        Cache.ValueWrapper wrapper = cache.get(key);

        Integer sequence;
        if (wrapper != null) {
            sequence = (Integer) wrapper.get();
            log.debug(sequence.toString());
            if (sequence < 10) {
                sequence = sequence + 1;
                log.debug(sequence.toString());
                cache.put(key, sequence);
            }
        } else {
            sequence = 0;
            cache.put(key, sequence);
        }

        return sequence;
    }

    /**
     * 아키네이터 결과
     *
     * @param userId 사용자의 ID 값
     * @return 사용자가 선택했던 답변들을 통해 추천 게임을 담은 리스트 반환
     *
     */
    private List<AkinatorResultDto> akinatorResult(Integer userId) {
        List<AkinatorResultDto> akinatorResultDto = new ArrayList<>();
        //TODO : 추천로직
        /**
         * 1. 게임 장르, 카테고리별로 나눠서 10개정도의 게임을 보여주고 여러개 고를 수 있도록
         * 2. 멀티플레이, 솔로플레잉 여부
         * 3. 최근 출시작 or 스테디셀러를 더 선호하는지
         * 4. 선호하는 게임 플랫폼 (PC, 콘솔, linux , mac)
         * 5. 게임 난이도
         * 6. 플레이타임 ( 10분 이하, 1~2시간, 이것보다 오래)
         * 7. 게임 내 목표 선호(스토리, 경쟁, 건설/창조)
         * **/
        return akinatorResultDto;
    }
}
