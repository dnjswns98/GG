package com.gg.application.akinator.service;

import com.gg.application.akinator.dto.UserPreferences;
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
import com.gg.application.game.dto.response.GameIdNamePair;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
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
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Consumer;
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

    private static final Integer BATCH_SIZE = 1000;
    /**
     * 사용자가 API 호출 시 질문, 선택지 리스트를 리턴
     *
     * @param userId 유저 ID 값
     * @return 해당 질문과 선택지들이 담긴 QuestionListDto 객체를 반환
     */
    public QuestionListDto getQuestions(Integer userId) {

        //0. 사용자 단계를 조회
        Integer sequence = getCache(userId);
        if (sequence == null) sequence = 1;

        //1. 만약 마지막 단계라면 결과를 보냄
        if (sequence == 7) {
            AkinatorResultDto results = akinatorResult(userId);
            return QuestionListDto.builder()
                    .isLastStep(true)
                    .result(results)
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
     *
     */
    private Integer getCache(Integer userId) {
        Cache cache = cacheManager.getCache("questions");
        String key = "akinator" + userId;
        if (cache == null) throw new NullPointerException("캐시가 비었어요");
        Cache.ValueWrapper wrapper = cache.get(key);

        Integer sequence;
        if (wrapper != null) {
            sequence = (Integer) wrapper.get();
            log.debug(sequence.toString());
            if (sequence < 7) {
                sequence = sequence + 1;
                log.debug(sequence.toString());
                cache.put(key, sequence);
            }
        } else {
            sequence = 1;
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
    private AkinatorResultDto akinatorResult(Integer userId) {
        long start = System.currentTimeMillis();
        log.debug("start time : {}", start);
        AkinatorResultDto.AkinatorResultDtoBuilder akinatorResultDto = AkinatorResultDto.builder();
        try {
            List<UserAnswers> userAnswers = userAnswersRepository.findByUser_UserId(userId);

            Map<Integer, Consumer<UserPreferences.UserPreferencesBuilder>> answerWeightMap = Map.ofEntries(
                    Map.entry(1, builder -> builder.multiplayer(1.0f)),
                    Map.entry(2, builder -> builder.multiplayer(0.0f)),
                    Map.entry(3, builder -> builder.recentRelease(1.0f)),
                    Map.entry(4, builder -> builder.recentRelease(0.0f)),
                    Map.entry(5, builder -> builder.platformPC(1.0f)),
                    Map.entry(6, builder -> builder.platformConsole(1.0f)),
                    Map.entry(7, builder -> builder.platformLinux(1.0f)),
                    Map.entry(8, builder -> builder.platformMac(1.0f)),
                    Map.entry(9, builder -> builder.difficultyEasy(1.0f)),
                    Map.entry(10, builder -> builder.difficultyMedium(1.0f)),
                    Map.entry(11, builder -> builder.difficultyHard(1.0f)),
                    Map.entry(12, builder -> builder.playtimeShort(1.0f)),
                    Map.entry(13, builder -> builder.playtimeMedium(1.0f)),
                    Map.entry(14, builder -> builder.playtimeLong(1.0f)),
                    Map.entry(15, builder -> builder.goalStory(1.0f)),
                    Map.entry(16, builder -> builder.goalCompetition(1.0f)),
                    Map.entry(17, builder -> builder.goalBuilding(1.0f))
            );
            Map<Integer, List<String>> answerGenreMap = Map.ofEntries(
                    // 리그 오브 레전드 (LoL)
                    Map.entry(18, List.of("대규모 멀티플레이어", "전략", "액션")),
                    // 포트나이트
                    Map.entry(19, List.of("액션", "슈팅", "생존", "대규모 멀티플레이어")),
                    // 마인크래프트
                    Map.entry(20, List.of("시뮬레이션", "샌드박스", "어드벤처")),
                    // 오버워치
                    Map.entry(21, List.of("액션", "슈팅", "대규모 멀티플레이어")),
                    // 젤다의 전설: 브레스 오브 더 와일드
                    Map.entry(22, List.of("어드벤처", "액션", "RPG")),
                    // FIFA 시리즈
                    Map.entry(23, List.of("스포츠", "시뮬레이션")),
                    // 어몽 어스 (Among Us)
                    Map.entry(24, List.of("파티 게임", "캐주얼", "대규모 멀티플레이어")),
                    // 템페스트 (Tempest)
                    Map.entry(25, List.of("액션", "어드벤처", "RPG")),
                    // 포켓몬 시리즈
                    Map.entry(26, List.of("RPG", "어드벤처")),
                    // 월드 오브 워크래프트 (WoW)
                    Map.entry(27, List.of("대규모 멀티플레이어", "RPG", "어드벤처"))
            );


            Map<Integer, List<String>> answerTagMap = Map.ofEntries(
                    Map.entry(18, List.of("Competitive", "Multiplayer", "MOBA", "Strategy")),                        // 리그 오브 레전드
                    Map.entry(19, List.of("Battle Royale", "Multiplayer", "Free to Play")),                         // 포트나이트
                    Map.entry(20, List.of("Sandbox", "Survival", "Exploration", "Creative")),                     // 마인크래프트
                    Map.entry(21, List.of("Hero Shooter", "Team-Based", "Multiplayer", "FPS")),                   // 오버워치
                    Map.entry(22, List.of("Adventure", "Open World", "Fantasy", "Story Rich")),                    // 젤다의 전설
                    Map.entry(23, List.of("Sports", "Simulation", "FIFA", "Multiplayer")),                        // FIFA 시리즈
                    Map.entry(24, List.of("Social Deduction", "Party Game", "Cooperative", "Multiplayer")),     // 어몽 어스
                    Map.entry(25, List.of("Racing", "Arcade", "Fast-Paced")),                                    // 템페스트
                    Map.entry(26, List.of("RPG", "Adventure", "Collectathon", "Fantasy")),                     // 포켓몬 시리즈
                    Map.entry(27, List.of("MMORPG", "RPG", "Fantasy", "Massively Multiplayer"))               // 월드 오브 워크래프트
            );

            Set<String> selectedGenres = new HashSet<>();
            Set<String> selectedTags = new HashSet<>();

            UserPreferences.UserPreferencesBuilder userPreferencesBuilder = UserPreferences.builder();
            for (UserAnswers ua : userAnswers) {
                int answerId = ua.getAnswer().getId();

                // 사용자가 선택한 게임의 장르와 태그를 담음
                if (answerId >= 18 && answerId <= 27) {
                    selectedGenres.addAll(answerGenreMap.get(answerId));
                    selectedTags.addAll(answerTagMap.get(answerId));
                }

                Consumer<UserPreferences.UserPreferencesBuilder> setter = answerWeightMap.get(answerId);
                if (setter != null) setter.accept(userPreferencesBuilder);
            }

            UserPreferences userPreferences = userPreferencesBuilder.build();

            // 1) 후보 게임 ID 조회 (장르/태그 기반)
            List<Long> candidateGameIds = gameRepository.findGameIdsByGenresAndTags(
                    new ArrayList<>(selectedGenres),
                    new ArrayList<>(selectedTags)
            );

            log.debug("candidateGameIds = {}", candidateGameIds.toArray().length);

            if (candidateGameIds.isEmpty()) {
                return akinatorResultDto.build();
            }

            // 2) 후보 게임 엔티티 조회
            List<Game> candidateGames = findGamesInBatches(candidateGameIds);

            // 3) 후보 게임들의 장르/태그 벌크 조회 후 맵핑
            Map<Long, List<String>> gameGenresMap = findAttributesInBatches(candidateGameIds, AttributeType.genre);
            Map<Long, List<String>> gameTagsMap = findAttributesInBatches(candidateGameIds, AttributeType.tag);

            // 4) 점수 계산 및 상위 10개 선별
            // 10개 보여줄지 한개만 보여줄지는 이후에 수정해야함
            Map<Game, Float> gameScoreMap = new HashMap<>();
            for (Game game : candidateGames) {
                List<String> gameGenres = gameGenresMap.getOrDefault(game.getId(), List.of());
                List<String> gameTags = gameTagsMap.getOrDefault(game.getId(), List.of());

                // test
                boolean containsGenre = gameGenres.stream()
                        .anyMatch(g -> selectedGenres.stream().anyMatch(sg -> sg.equalsIgnoreCase(g)));
                boolean containsTag = gameTags.stream()
                        .anyMatch(t -> selectedTags.stream().anyMatch(st -> st.equalsIgnoreCase(t)));

                if (!containsGenre && !containsTag) {
                    log.debug("Game '{}' (id={}) does not contain any selected genre or tag",
                            game.getGameName(), game.getId());
                }

                float score = calculateGameScore(
                        game,
                        userPreferences,
                        gameGenres,
                        gameTags,
                        selectedGenres,
                        selectedTags
                );
                gameScoreMap.put(game, score);
            }

            List<Game> rankedGames = gameScoreMap.entrySet().stream()
                    .sorted(Map.Entry.<Game, Float>comparingByValue().reversed())
                    .map(Map.Entry::getKey)
                    .limit(10)
                    .toList();

            if (!rankedGames.isEmpty()) {
                Game topGame = rankedGames.getFirst();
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
            log.debug("timeDiff  : {}", endTime - start);
            // 캐시 정리
            if(getCache(userId) != null){
                cacheManager.getCache("questions").evict("akinator" + userId);
            }
            // 유저 응답정보 db 정리
            userAnswersRepository.deleteAllByUser_UserId(userId);
        }
    }

    /**
     * 게임의 가중치 점수 계산
     *
     * @param game            게임 엔티티
     * @param userPreferences 사용자 선호도
     * @param gameGenres      게임의 장르 리스트
     * @param gameTags        게임의 태그 리스트
     * @return 총 가중치 점수
     */
    private float calculateGameScore(
            Game game,
            UserPreferences userPreferences,
            List<String> gameGenres,
            List<String> gameTags,
            Set<String> selectedGenres,
            Set<String> selectedTags
    ) {
        float totalScore = 0.0f;

        // 1. 플랫폼 매칭 점수 (각 플랫폼 가중치 합산)
        float platformScore = calculatePlatformScore(game, userPreferences);

        // 2. 멀티플레이어 여부 점수
        float multiplayerScore = calculateMultiplayerScore(game, userPreferences);

        // 3. 최근 출시작 여부 점수
        float recentReleaseScore = calculateRecentReleaseScore(game, userPreferences);

        // 4. 난이도 점수
        float difficultyScore = calculateDifficultyScore(gameTags, userPreferences);

        // 5. 플레이타임 점수
        float playtimeScore = calculatePlaytimeScore(game, userPreferences);

        // 6. 목표(goal) 점수 (태그 기반으로 판단)
        float goalScore = calculateGoalScore(gameTags, userPreferences);

        // 7. 장르 매칭 보너스 점수
        float genreBonusScore = calculateGenreBonusScore(gameGenres, selectedGenres);

        // 8. 태그 매칭 보너스 점수
        float tagBonusScore = calculateTagBonusScore(gameTags, selectedTags);

        totalScore = platformScore + multiplayerScore + recentReleaseScore +
                difficultyScore + playtimeScore + goalScore +
                genreBonusScore + tagBonusScore;

        return totalScore;
    }

    /**
     * 플랫폼 매칭 점수 계산
     */
    private float calculatePlatformScore(Game game, UserPreferences prefs) {
        float score = 0.0f;

        // PC 플랫폼
        if (game.getIsWindow() && prefs.getPlatformPC() != null && prefs.getPlatformPC() > 0) {
            score += prefs.getPlatformPC();
        }

        // Mac 플랫폼
        if (game.getIsMac() && prefs.getPlatformMac() != null && prefs.getPlatformMac() > 0) {
            score += prefs.getPlatformMac();
        }

        // Linux 플랫폼
        if (game.getIsLinux() && prefs.getPlatformLinux() != null && prefs.getPlatformLinux() > 0) {
            score += prefs.getPlatformLinux();
        }

        return score;
    }

    /**
     * 멀티플레이어 여부 점수 계산
     * peak_ccu (Peak Concurrent Users)가 높으면 멀티플레이어 게임으로 판단
     */
    private float calculateMultiplayerScore(Game game, UserPreferences prefs) {
        if (prefs.getMultiplayer() == null) return 0.0f;

        // peak_ccu가 1000 이상이면 멀티플레이어 게임으로 판단
        boolean isMultiplayer = game.getPeakCcu() != null && game.getPeakCcu() >= 1000;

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
    private float calculateRecentReleaseScore(Game game, UserPreferences prefs) {
        if (prefs.getRecentRelease() == null || game.getReleaseDate() == null) {
            return 0.0f;
        }

        LocalDate now = LocalDate.now();
        LocalDate releaseDate = game.getReleaseDate();

        // 최근 출시작 기준: 최근 2년 이내 출시
        boolean isRecentRelease = ChronoUnit.YEARS.between(releaseDate, now) <= 2;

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
        boolean isEasy = false;
        boolean isMedium = false;
        boolean isHard = false;

        // 태그에서 난이도 관련 키워드 확인
        for (String tag : gameTags) {
//            log.debug("tag : {}", tag);
            if (tag.equalsIgnoreCase("Casual")) isEasy = true;
            if (tag.equalsIgnoreCase("Difficult") || tag.equalsIgnoreCase("Unforgiving") || tag.equalsIgnoreCase("Perma Death"))
                isHard = true;
            else isMedium = true;
        }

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
     */
    private float calculatePlaytimeScore(Game game, UserPreferences prefs) {
        if (game.getAveragePlaytimeForever() == null) {
            return 0.0f;
        }

        int playtime = game.getAveragePlaytimeForever();

        // 플레이타임 기준 정의
        // Short: 10시간 이하
        // Medium: 10-50시간
        // Long: 50시간 이상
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
     */
    private float calculateGoalScore(List<String> gameTags, UserPreferences prefs) {
        float score = 0.0f;
        boolean hasStory = false;
        boolean hasCompetition = false;
        boolean hasBuilding = false;
        // 스토리 관련 태그
        for(String tag : gameTags) {
            String lowerTag = tag.toLowerCase();

            if (!hasStory && (lowerTag.contains("story") || lowerTag.contains("narrative") || lowerTag.contains("campaign"))) {
                hasStory = true;
            }

            if (!hasCompetition && (lowerTag.contains("competitive") || lowerTag.contains("pvp") || lowerTag.contains("sports"))) {
                hasCompetition = true;
            }

            if (!hasBuilding && (lowerTag.contains("building") || lowerTag.contains("crafting") || lowerTag.contains("sandbox"))) {
                hasBuilding = true;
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

        // 선택한 장르와 게임 장르가 일치하는 개수
        long matchCount = gameGenres.stream()
                .map(String::toLowerCase)
                .filter(genre -> selectedGenres.stream()
                        .anyMatch(selected -> selected.toLowerCase().equals(genre)))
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

        long matchCount = gameTags.stream()
                .map(String::toLowerCase)
                .filter(tag -> selectedTags.stream()
                        .anyMatch(selected -> selected.toLowerCase().equals(tag)))
                .count();

        if (matchCount == 0) return 0.0f;

        // 태그는 장르보다 가중치 낮게
        return matchCount * 1.0f;
    }

    public List<Game> findGamesInBatches(List<Long> candidateGameIds) {
        List<Game> results = new ArrayList<>();

        for (int i = 0; i < candidateGameIds.size(); i += BATCH_SIZE) {
            int end = Math.min(i + BATCH_SIZE, candidateGameIds.size());
            List<Long> batch = candidateGameIds.subList(i, end);

            List<Game> batchGames = gameRepository.findAllById(batch);
            results.addAll(batchGames);
        }
        log.debug("Games found: " + results.size());
        return results;
    }

    public Map<Long, List<String>> findAttributesInBatches(List<Long> gameIds, AttributeType type) {
        Map<Long, List<String>> results = new HashMap<>();

        for (int i = 0; i < gameIds.size(); i += BATCH_SIZE) {
            int end = Math.min(i + BATCH_SIZE, gameIds.size());
            List<Long> batch = gameIds.subList(i, end);

            List<GameIdNamePair> batchPairs = gameRepository.findAttributeNamebyGameIdAndType(batch, type);
            batchPairs.forEach(pair ->
                    results.computeIfAbsent(pair.getGameId(), k -> new ArrayList<>()).add(pair.getName())
            );
        }
        return results;
    }

}