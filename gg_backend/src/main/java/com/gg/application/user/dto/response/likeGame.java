package com.gg.application.user.dto.response;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class likeGame{
    private Long gameId;
    private String gameName;
    private String headerImage;
}
