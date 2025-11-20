package com.gg.application.game.dto.response;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Getter
@NoArgsConstructor
public class GameDetailResponseDto {
    private Long gameId;
    private String gameName;
    private LocalDate releaseDate;
    private int gameInitialPrice;
    private int gameDiscount;
    private int gameFinalPrice;
    private String gameDescription;
    private int positive;
    private int negative;
    private Boolean isWindow;
    private Boolean isMac;
    private Boolean isLinux;
    private int averagePlaytime2weeks;
    private int averagePlaytimeForever;
    private int peakCcu;
    private float rating;
    private int likeCount;

    private List<String> developers;
    private List<String> publishers;
    private List<String> genres;
    private List<String> tags;
    private List<String> categories;
    private List<String> languages;

    private String headerImage;
    private List<String> screenshots;
    private List<String> movies;

    public GameDetailResponseDto(
            Long gameId, String gameName, LocalDate releaseDate,
            int gameInitialPrice, int gameDiscount, int gameFinalPrice,
            String gameDescription, int positive, int negative,
            Boolean isWindow, Boolean isMac, Boolean isLinux,
            int averagePlaytime2weeks, int averagePlaytimeForever,
            int peakCcu, float rating, int likeCount,
            List<String> developers, List<String> publishers, List<String> genres,
            List<String> tags, List<String> categories, List<String> languages,
            String headerImage, List<String> screenshots, List<String> movies
    ) {
        this.gameId = gameId;
        this.gameName = gameName;
        this.releaseDate = releaseDate;
        this.gameInitialPrice = gameInitialPrice;
        this.gameDiscount = gameDiscount;
        this.gameFinalPrice = gameFinalPrice;
        this.gameDescription = gameDescription;
        this.positive = positive;
        this.negative = negative;
        this.isWindow = isWindow;
        this.isMac = isMac;
        this.isLinux = isLinux;
        this.averagePlaytime2weeks = averagePlaytime2weeks;
        this.averagePlaytimeForever = averagePlaytimeForever;
        this.peakCcu = peakCcu;
        this.rating = rating;
        this.likeCount = likeCount;
        this.developers = developers;
        this.publishers = publishers;
        this.genres = genres;
        this.tags = tags;
        this.categories = categories;
        this.languages = languages;
        this.headerImage = headerImage;
        this.screenshots = screenshots;
        this.movies = movies;
    }
}
