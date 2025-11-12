package com.gg.application.akinator.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Collectors;

@Getter
@AllArgsConstructor
public enum AnswerType {
    // 선호도 설정 답변들 (1-17)
    MULTIPLAYER_YES(1, builder -> builder.multiplayer(1.0f)),
    MULTIPLAYER_NO(2, builder -> builder.multiplayer(0.0f)),
    RECENT_RELEASE_YES(3, builder -> builder.recentRelease(1.0f)),
    RECENT_RELEASE_NO(4, builder -> builder.recentRelease(0.0f)),
    PLATFORM_PC(5, builder -> builder.platformPC(1.0f)),
    PLATFORM_CONSOLE(6, builder -> builder.platformConsole(1.0f)),
    PLATFORM_LINUX(7, builder -> builder.platformLinux(1.0f)),
    PLATFORM_MAC(8, builder -> builder.platformMac(1.0f)),
    DIFFICULTY_EASY(9, builder -> builder.difficultyEasy(1.0f)),
    DIFFICULTY_MEDIUM(10, builder -> builder.difficultyMedium(1.0f)),
    DIFFICULTY_HARD(11, builder -> builder.difficultyHard(1.0f)),
    PLAYTIME_SHORT(12, builder -> builder.playtimeShort(1.0f)),
    PLAYTIME_MEDIUM(13, builder -> builder.playtimeMedium(1.0f)),
    PLAYTIME_LONG(14, builder -> builder.playtimeLong(1.0f)),
    GOAL_STORY(15, builder -> builder.goalStory(1.0f)),
    GOAL_COMPETITION(16, builder -> builder.goalCompetition(1.0f)),
    GOAL_BUILDING(17, builder -> builder.goalBuilding(1.0f)),
    // 가격 선호도 (28-32)
    PRICE_UNDER_10K(28, builder -> builder.gamePrice(10000.0f)),      
    PRICE_10K_30K(29, builder -> builder.gamePrice(20000.0f)),         // 1만원~3만원 (중간값)
    PRICE_30K_70K(30, builder -> builder.gamePrice(50000.0f)),         // 3만원~7만원 (중간값)
    PRICE_OVER_70K(31, builder -> builder.gamePrice(70000.0f)),        // 7만원 이상 (최소값)
    PRICE_FREE(32, builder -> builder.gamePrice(0.0f)),               // 무료 게임
    
    // 게임 선택 답변들 (18-27)
    GAME_LOL(18, null,
            List.of("대규모 멀티플레이어", "전략", "액션"),
            List.of("Competitive", "Multiplayer", "MOBA", "Strategy")),
    GAME_FORTNITE(19, null,
            List.of("액션", "슈팅", "생존", "대규모 멀티플레이어"),
            List.of("Battle Royale", "Multiplayer", "Free to Play")),
    GAME_MINECRAFT(20, null,
            List.of("시뮬레이션", "샌드박스", "어드벤처"),
            List.of("Sandbox", "Survival", "Exploration", "Creative")),
    GAME_OVERWATCH(21, null,
            List.of("액션", "슈팅", "대규모 멀티플레이어"),
            List.of("Hero Shooter", "Team-Based", "Multiplayer", "FPS")),
    GAME_ZELDA(22, null,
            List.of("어드벤처", "액션", "RPG"),
            List.of("Adventure", "Open World", "Fantasy", "Story Rich")),
    GAME_FIFA(23, null,
            List.of("스포츠", "시뮬레이션"),
            List.of("Sports", "Simulation", "FIFA", "Multiplayer")),
    GAME_AMONG_US(24, null,
            List.of("파티 게임", "캐주얼", "대규모 멀티플레이어"),
            List.of("Social Deduction", "Party Game", "Cooperative", "Multiplayer")),
    GAME_TEMPEST(25, null,
            List.of("액션", "어드벤처", "RPG"),
            List.of("Racing", "Arcade", "Fast-Paced")),
    GAME_POKEMON(26, null,
            List.of("RPG", "어드벤처"),
            List.of("RPG", "Adventure", "Collectathon", "Fantasy")),
    GAME_WOW(27, null,
            List.of("대규모 멀티플레이어", "RPG", "어드벤처"),
            List.of("MMORPG", "RPG", "Fantasy", "Massively Multiplayer"));

    private final int answerId;
    private final Consumer<UserPreferences.UserPreferencesBuilder> preferenceSetter;
    private final List<String> genres;
    private final List<String> tags;

    AnswerType(int answerId, Consumer<UserPreferences.UserPreferencesBuilder> preferenceSetter) {
        this(answerId, preferenceSetter, List.of(), List.of());
    }

    private static final Map<Integer, AnswerType> ANSWER_TYPE_MAP =
            Arrays.stream(AnswerType.values())
                    .collect(Collectors.toMap(AnswerType::getAnswerId, Function.identity()));

    public static AnswerType fromAnswerId(int answerId) {
        return ANSWER_TYPE_MAP.get(answerId);
    }

    public boolean isGameSelection() {
        return answerId >= 18 && answerId <= 27;
    }
}
