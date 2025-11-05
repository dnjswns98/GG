package com.gg.application.akinator.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AkinatorResultDto{
    private Long gameId;
    private String gameName;
    private String headerImage;
    private Integer gamePrice;
}
