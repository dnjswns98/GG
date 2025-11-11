package com.gg.application.game.controller;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.GameDetailResponseDto;
import com.gg.application.game.dto.response.GameListResponseDto;
import com.gg.application.game.dto.response.GameMediaResponseDto;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.game.dto.response.PlayerRankingResponseDto;
import com.gg.application.game.service.GameService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
            @ParameterObject  GameListRequestDto req,
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기") @RequestParam(defaultValue = "20") int size,
            @Parameter(description = "정렬 키(rating|price|releaseDate|discount|like|averagePlaytime2weeks|averagePlaytimeForever)")
            @RequestParam(defaultValue = "averagePlaytime2weeks") String sort,
            @Parameter(description = "정렬 방향(asc|desc)")
            @RequestParam(defaultValue = "desc") String order,
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        PageResponse<GameListResponseDto> body = gameService.getGames(req, page, size, sort, order, user);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/{gameId}/medias")
    public ResponseEntity<GameMediaResponseDto> getGameMedia(@PathVariable long gameId) {
        GameMediaResponseDto dto = gameService.getGameMedia(gameId);
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/players/rankings")
    @Operation(summary = "플레이어 수 랭킹", description = "Redis의 전체 랭킹에서 조회 (top100/top500/top1000은 전체 랭킹에서 필터링)")
    public ResponseEntity<PageResponse<PlayerRankingResponseDto>> getPlayerRankings(
            @Parameter(description = "랭킹 그룹 (top100|top500|top1000|all) - 전체 랭킹에서 해당 개수만큼만 조회") @RequestParam(defaultValue = "top100") String group,
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기") @RequestParam(defaultValue = "20") int size
    ) {
        PageResponse<PlayerRankingResponseDto> rankings = gameService.getPlayerRankings(group, page, size);
        return ResponseEntity.ok(rankings);
    }
}
