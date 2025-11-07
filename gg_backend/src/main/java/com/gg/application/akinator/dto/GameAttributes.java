package com.gg.application.akinator.dto;

import lombok.*;

import java.util.List;

@Getter
@Builder
@AllArgsConstructor
@EqualsAndHashCode
public class GameAttributes {
    private List<String> genres;
    private List<String> tags;
}
