package com.gg.application.user.dto.response;

import lombok.*;

import java.util.List;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserSummaryResponseDto {
    private Long reviewCount;       // 내가 작성한 리뷰 수
    private Long totalHelpfulCount; // 총 도움돼요 받은 수
    private List<GenreRatio> ownedGenreRatio;

    @Getter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class GenreRatio {
        private String genre;
        private double ratio;           // 보유 장르 비율
        private Float totalPlaytime;    // 장르별 총 플레이타임(시간)
        private Float recentPlaytime;
    }
}
