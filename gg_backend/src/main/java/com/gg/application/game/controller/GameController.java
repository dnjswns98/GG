package com.gg.application.game.controller;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.service.GameService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/games")
@RequiredArgsConstructor
public class GameController {

    private final GameService gameService;

    @GetMapping("/{gameId}")
    public ResponseEntity<GameDetailResponseDto> getGameDetail(@PathVariable long gameId) {
        GameDetailResponseDto dto = gameService.getGameDetail(gameId);
        return ResponseEntity.ok(dto);
    }

    @GetMapping
    @Operation(summary = "게임 목록", description = "게임 목록 조회(필터, 정렬, 검색)")
    public ResponseEntity<PageResponse<GameListResponseDto>> getGames(
            @ParameterObject GameListRequestDto req,
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기") @RequestParam(defaultValue = "20") int size
    ) {
        PageResponse<GameListResponseDto> body = gameService.getGames(req, page, size);
        return ResponseEntity.ok(body);
    }
}
