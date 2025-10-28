package com.gg.application.game.controller;

import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.service.GameService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/game")
@RequiredArgsConstructor
public class GameController {

    private final GameService gameService;

    @GetMapping("/{gameId}")
    public ResponseEntity<GameDetailResponseDto> getGameDetail(@PathVariable long gameId) {
        GameDetailResponseDto dto = gameService.getGameDetail(gameId);
        return ResponseEntity.ok(dto);
    }
}
