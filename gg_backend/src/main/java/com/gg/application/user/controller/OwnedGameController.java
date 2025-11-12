package com.gg.application.user.controller;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.game.dto.response.PageResponse;
import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.gg.application.user.service.OwnedGameService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/library")
public class OwnedGameController {

    private final OwnedGameService ownedGameService;

    @PostMapping("/me")
    @Operation(summary = "보유 게임 연동(비동기)")
    public ResponseEntity<Void> syncOwnedGamesAsync(@AuthenticationPrincipal CustomUserDetails userDetails) {
        ownedGameService.syncOwnedGames(userDetails);
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/develop")
    @Operation(summary = "개발자용 보유 게임 연동", description = "유저 번호와 스팀 아이디로 연동")
    public ResponseEntity<Void> syncOwnedGameDeveloper(Long steamId, Integer userId) {
        ownedGameService.syncOwnedGamesDevelopers(steamId, userId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/me")
    @Operation(summary = "보유 게임 목록 조회", description = "필터링 및 정렬 지원")
    public ResponseEntity<PageResponse<OwnedGameListResponseDto>> getOwnedGames(
            @ParameterObject GameListRequestDto req,
            @Parameter(description = "페이지(0-base)") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "페이지 크기") @RequestParam(defaultValue = "20") int size,
            @Parameter(description = "정렬 키(rating|price|releaseDate|like|averagePlaytimeForever|ownedPlaytimeForever)") @RequestParam(defaultValue = "ownedPlaytimeForever") String sort,
            @Parameter(description = "정렬 방향(asc|desc)") @RequestParam(defaultValue = "desc") String order,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        PageResponse<OwnedGameListResponseDto> result = ownedGameService.getOwnedGames(userDetails, req, page, size, sort, order);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/develop")
    @Operation(summary = "개발자용 보유 게임 목록 조회", description = "유저 번호로 검색")
    public ResponseEntity<List<OwnedGameListResponseDto>> getOwnedGamesDeveloper(
           Integer userId) {
        List<OwnedGameListResponseDto> ownedGames = ownedGameService.getOwnedGamesDeveloper(userId);
        return ResponseEntity.ok(ownedGames);
    }

}
