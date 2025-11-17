package com.gg.application.akinator.dto;

import lombok.Builder;
import lombok.Data;


/**
 * 1. 게임 장르, 카테고리별로 나눠서 10개정도의 게임을 보여주고 여러개 고를 수 있도록
 * 2. 멀티플레이, 솔로플레잉 여부
 * 3. 최근 출시작 or 스테디셀러를 더 선호하는지
 * 4. 선호하는 게임 플랫폼 (PC, 콘솔, linux , mac)
 * 5. 게임 난이도
 * 6. 총 플레이타임 (10시간 이하, 10-50시간, 50시간 이상)
 * 7. 게임 내 목표 선호(스토리, 경쟁, 건설/창조)
 * **/

@Data
@Builder
public class UserPreferences {
    // 게임 장르
    Float genreAction;
    Float genreStrategy;

    // 멀티플레이 여부
    Float multiplayer;

    // 최근 출시작 vs 스테디셀러 선호도
    Float recentRelease;

    // 플랫폼 선호
    Float platformPC;
    Float platformConsole;
    Float platformLinux;
    Float platformMac;

    // 게임 난이도
    Float difficultyEasy;
    Float difficultyMedium;
    Float difficultyHard;

    // 플레이 타임
    Float playtimeShort;
    Float playtimeMedium;
    Float playtimeLong;

    // 게임 내 목표 선호
    Float goalStory;
    Float goalCompetition;
    Float goalBuilding;

    // 게임 가격
    Integer gamePrice;
}
