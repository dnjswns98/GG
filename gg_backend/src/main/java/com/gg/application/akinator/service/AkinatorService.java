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

            // 1) 후보 게임 ID 조회 (장르/태그 기반)
            long step1Start = System.currentTimeMillis();
            List<Long> candidateGameIds = gameRepository.findGameIdsByGenresAndTags(
                    new ArrayList<>(selectedGenres),
                    new ArrayList<>(selectedTags)
            );
            long step1End = System.currentTimeMillis();
            log.debug("1. 후보 게임 ID 조회 완료: {}개 ({}초 소요)",
                    candidateGameIds.size(), (step1End - step1Start) / 1000.0);

            if (candidateGameIds.isEmpty()) {
                return akinatorResultDto.build();
            }

            // 2) Game과 속성을 한 번에 조회
            long step2Start = System.currentTimeMillis();
            List<GameCriteria> gameCriteriaList = gameRepository.findGamesWithAttributes(candidateGameIds);
            long step2End = System.currentTimeMillis();
            log.debug("2. GameAttributes 조회 완료: {}개 ({}초 소요)",
                    gameCriteriaList.size(), (step2End - step2Start) / 1000.0);

            // 3) 점수 계산
            long step3Start = System.currentTimeMillis();
            log.debug("3. 점수 계산 시작");
            Map<Long, Float> gameScoreMap = new HashMap<>();
            Map<Long, GameCriteria> gameAttributesMap = new HashMap<>();

            for (GameCriteria gameAttr : gameCriteriaList) {
                if (gameAttr.getId() == null) continue;

                float score = calculateGameScore(
                        gameAttr,
                        userPreferences,
                        selectedGenres,
                        selectedTags
                );
                gameScoreMap.put(gameAttr.getId(), score);
                gameAttributesMap.put(gameAttr.getId(), gameAttr);
            }
            long step3End = System.currentTimeMillis();
            log.debug("4. 점수 계산 완료 ({}초 소요)", (step3End - step3Start) / 1000.0);

            Optional<Map.Entry<Long, Float>> rankedGame = gameScoreMap.entrySet()
                    .stream()
                    .max(Map.Entry.comparingByValue());

            if (rankedGame.isPresent()) {
                Long bestGameId = rankedGame.get().getKey();
                GameCriteria topGame = gameAttributesMap.get(bestGameId);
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

    /**
     * 게임의 가중치 점수 계산
     *
     * @param gameCriteria    게임 속성 정보
     * @param userPreferences 사용자 선호도
     * @param selectedTags    게임의 태그 리스트
     * @param selectedGenres  게임의 장르 리스트
     * @return 총 가중치 점수
     */
    private float calculateGameScore(
            GameCriteria gameCriteria,
            UserPreferences userPreferences,
            Set<String> selectedGenres,
            Set<String> selectedTags
    ) {
        float totalScore = 0.0f;

        // 1. 플랫폼 매칭 점수 (각 플랫폼 가중치 합산)
        float platformScore = calculatePlatformScore(gameCriteria, userPreferences);

        // 2. 멀티플레이어 여부 점수
        float multiplayerScore = calculateMultiplayerScore(gameCriteria, userPreferences);

        // 3. 최근 출시작 여부 점수
        float recentReleaseScore = calculateRecentReleaseScore(gameCriteria, userPreferences);

        // 4. 난이도 점수
        float difficultyScore = calculateDifficultyScore(gameCriteria.getTags(), userPreferences);

        // 5. 플레이타임 점수
        float playtimeScore = calculatePlaytimeScore(gameCriteria, userPreferences);

        // 6. 목표(goal) 점수 (태그 기반으로 판단)
        float goalScore = calculateGoalScore(gameCriteria.getTags(), userPreferences);

        // 7. 장르 매칭 보너스 점수
        float genreBonusScore = calculateGenreBonusScore(gameCriteria.getGenres(), selectedGenres);

        // 8. 태그 매칭 보너스 점수
        float tagBonusScore = calculateTagBonusScore(gameCriteria.getTags(), selectedTags);

        // 9. 가격 점수
        float priceScore = calculatePriceScore(gameCriteria, userPreferences);

        // 10. 잘 알려진 게임

        totalScore = platformScore + multiplayerScore + recentReleaseScore +
                difficultyScore + playtimeScore + goalScore +
                genreBonusScore + tagBonusScore + priceScore;

        return totalScore;
    }

    /**
     * 유저가 선호하는 게임가격 계산
     *
     */
    private float calculatePriceScore(GameCriteria gameCriteria, UserPreferences userPreferences) {
        Integer gamePrice = gameCriteria.getGameInitialPrice();

        // 무료게임인 경우
        if (gamePrice == null) {
            return (userPreferences.getGamePrice() == 0.0f) ? 1.0f : 0.0f;
        }

        float priceGap = Math.abs(gamePrice - userPreferences.getGamePrice());
        float priceRatio = priceGap / userPreferences.getGamePrice();
        float score;

        if (priceRatio <= 0.1) {
            score = 1.0f;
        } else if (priceRatio <= 0.3) {
            score = 0.8f;
        } else if (priceRatio <= 0.7) {
            score = 0.2f;
        } else {
            score = 0.0f;
        }
        return score;
    }


    /**
     * 플랫폼 매칭 점수 계산
     */
    private float calculatePlatformScore(GameCriteria gameCriteria, UserPreferences prefs) {
        float score = 0.0f;

        // PC 플랫폼
        if (gameCriteria.getIsWindow() != null && gameCriteria.getIsWindow()
                && prefs.getPlatformPC() != null && prefs.getPlatformPC() > 0) {
            score += prefs.getPlatformPC();
        }

        // Mac 플랫폼
        if (gameCriteria.getIsMac() != null && gameCriteria.getIsMac()
                && prefs.getPlatformMac() != null && prefs.getPlatformMac() > 0) {
            score += prefs.getPlatformMac();
        }

        // Linux 플랫폼
        if (gameCriteria.getIsLinux() != null && gameCriteria.getIsLinux()
                && prefs.getPlatformLinux() != null && prefs.getPlatformLinux() > 0) {
            score += prefs.getPlatformLinux();
        }

        return score;
    }

    /**
     * 멀티플레이어 여부 점수 계산
     * peak_ccu (Peak Concurrent Users)가 높으면 멀티플레이어 게임으로 판단
     */
    private float calculateMultiplayerScore(GameCriteria gameCriteria, UserPreferences prefs) {
        if (prefs.getMultiplayer() == null) return 0.0f;

        // peak_ccu가 1000 이상이면 멀티플레이어 게임으로 판단
        boolean isMultiplayer = gameCriteria.getPeakCcu() != null && gameCriteria.getPeakCcu() >= 1000;

        if (isMultiplayer && prefs.getMultiplayer() > 0) {
            return prefs.getMultiplayer();
        } else if (!isMultiplayer && prefs.getMultiplayer() == 0) {
            return 1.0f; // 싱글플레이어 선호시 싱글플레이어 게임에 보너스
        }

        return 0.0f;
    }

    /**
     * 최근 출시작 여부 점수 계산
     */
    private float calculateRecentReleaseScore(GameCriteria gameCriteria, UserPreferences prefs) {
        if (prefs.getRecentRelease() == null || gameCriteria.getReleaseDate() == null) {
            return 0.0f;
        }

        LocalDate now = LocalDate.now();
        LocalDate releaseDate = gameCriteria.getReleaseDate();

        // 최근 출시작 기준: 최근 2년 이내 출시
        boolean isRecentRelease = ChronoUnit.YEARS.between(releaseDate, now) <= 1;

        if (isRecentRelease && prefs.getRecentRelease() > 0) {
            return prefs.getRecentRelease();
        } else if (!isRecentRelease && (prefs.getRecentRelease() == null || prefs.getRecentRelease() == 0)) {
            return 0.0f;
        }

        return 0.0f;
    }

    /**
     * 난이도 점수 계산 (태그 기반)
     */
    private float calculateDifficultyScore(List<String> gameTags, UserPreferences prefs) {
        float score = 0.0f;

        Set<String> lowerTags = gameTags.stream()
                .map(String::toLowerCase)
                .collect(Collectors.toSet());

        boolean isEasy = lowerTags.contains("casual");
        boolean isHard = lowerTags.contains("difficult")
                || lowerTags.contains("unforgiving")
                || lowerTags.contains("perma death");
        boolean isMedium = !(isEasy || isHard) && !lowerTags.isEmpty();

        if (isEasy && prefs.getDifficultyEasy() != null && prefs.getDifficultyEasy() > 0) {
            score += prefs.getDifficultyEasy();
        }
        if (isMedium && prefs.getDifficultyMedium() != null && prefs.getDifficultyMedium() > 0) {
            score += prefs.getDifficultyMedium();
        }
        if (isHard && prefs.getDifficultyHard() != null && prefs.getDifficultyHard() > 0) {
            score += prefs.getDifficultyHard();
        }

        return score;
    }

    /**
     * 플레이타임 점수 계산
     * 총 플레이타임(누적 플레이 시간) 기준 정의
     * Short: 10시간 이하
     * Medium: 10-50시간
     * Long: 50시간 이상
     */
    private float calculatePlaytimeScore(GameCriteria gameCriteria, UserPreferences prefs) {
        if (gameCriteria.getAveragePlaytimeForever() == null) {
            return 0.0f;
        }

        int playtime = gameCriteria.getAveragePlaytimeForever();

        boolean isShort = playtime <= 10;
        boolean isMedium = playtime > 10 && playtime <= 50;
        boolean isLong = playtime > 50;

        float score = 0.0f;

        if (isShort && prefs.getPlaytimeShort() != null && prefs.getPlaytimeShort() > 0) {
            score += prefs.getPlaytimeShort();
        }
        if (isMedium && prefs.getPlaytimeMedium() != null && prefs.getPlaytimeMedium() > 0) {
            score += prefs.getPlaytimeMedium();
        }
        if (isLong && prefs.getPlaytimeLong() != null && prefs.getPlaytimeLong() > 0) {
            score += prefs.getPlaytimeLong();
        }

        return score;
    }

    /**
     * 목표(goal) 점수 계산 (태그 기반)
     * TODO : 비효율적으로 계속해서 lowercase()를 호출하고 있음
     */
    private float calculateGoalScore(List<String> gameTags, UserPreferences prefs) {
        float score = 0.0f;
        boolean hasStory = false;
        boolean hasCompetition = false;
        boolean hasBuilding = false;

        Set<String> lowerTags = gameTags.stream()
                .map(String::toLowerCase)
                .collect(Collectors.toSet());

        for (String lowerTag : lowerTags) {
            if (!hasStory && (lowerTag.contains("story") || lowerTag.contains("narrative") || lowerTag.contains("campaign"))) {
                hasStory = true;
            }

            if (!hasCompetition && (lowerTag.contains("competitive") || lowerTag.contains("pvp") || lowerTag.contains("sports"))) {
                hasCompetition = true;
            }

            if (!hasBuilding && (lowerTag.contains("building") || lowerTag.contains("crafting") || lowerTag.contains("sandbox"))) {
                hasBuilding = true;
            }

            if (hasStory && hasCompetition && hasBuilding) {
                break;
            }
        }

        if (hasStory && prefs.getGoalStory() != null && prefs.getGoalStory() > 0) {
            score += prefs.getGoalStory();
        }
        if (hasCompetition && prefs.getGoalCompetition() != null && prefs.getGoalCompetition() > 0) {
            score += prefs.getGoalCompetition();
        }
        if (hasBuilding && prefs.getGoalBuilding() != null && prefs.getGoalBuilding() > 0) {
            score += prefs.getGoalBuilding();
        }

        return score;
    }

    /**
     * 장르 매칭 보너스 점수
     */
    private float calculateGenreBonusScore(List<String> gameGenres, Set<String> selectedGenres) {
        if (selectedGenres.isEmpty() || gameGenres.isEmpty()) {
            return 0.0f;
        }

        Set<String> lowerSelectedGenres = selectedGenres.stream()
                .map(String::toLowerCase)
                .collect(Collectors.toSet());

        // 선택한 장르와 게임 장르가 일치하는 개수
        long matchCount = gameGenres.stream()
                .map(String::toLowerCase)
                .filter(lowerSelectedGenres::contains)
                .count();

        if (matchCount == 0) return 0.0f;

        // 일치하는 장르가 많을수록 높은 점수
        return matchCount * 2.0f;
    }

    /**
     * 태그 매칭 보너스 점수
     */
    private float calculateTagBonusScore(List<String> gameTags, Set<String> selectedTags) {
        if (selectedTags.isEmpty() || gameTags.isEmpty()) {
            return 0.0f;
        }

        Set<String> lowerSelectedTags = selectedTags.stream()
                .map(String::toLowerCase)
                .collect(Collectors.toSet());

        long matchCount = gameTags.stream()
                .map(String::toLowerCase)
                .filter(lowerSelectedTags::contains)
                .count();

        if (matchCount == 0) return 0.0f;

        // 태그는 장르보다 가중치 낮게
        return matchCount * 1.0f;
    }

}