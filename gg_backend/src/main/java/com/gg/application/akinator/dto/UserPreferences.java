package com.gg.application.akinator.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class UserPreferences {
    Float genreAction;
    Float genreStrategy;
    Float multiplayer;
    Float recentRelease;
    Float platformPC;
    Float difficultyHard;
    Float playtimeShort;
    Float goalCompetition;
}
