package com.gg.application.akinator.dto;

import lombok.*;

import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
@Setter
@AllArgsConstructor
@EqualsAndHashCode
public class GameAttributes {
    // Game 필드
    private Long id;
    private String gameName;
    private Integer gameInitialPrice;
    private String headerImage;
    private Boolean isWindow;
    private Boolean isMac;
    private Boolean isLinux;
    private Integer peakCcu;
    private LocalDate releaseDate;
    private Integer averagePlaytimeForever;
    
    // 속성
    private List<String> genres;
    private List<String> tags;
}
