package com.gg.application.user.controller;

import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.gg.application.user.service.OwnedGameService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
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
    @Operation(summary = "보유 게임 목록 조회")
    public ResponseEntity<List<OwnedGameListResponseDto>> getOwnedGames(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<OwnedGameListResponseDto> ownedGames = ownedGameService.getOwnedGames(userDetails);
        return ResponseEntity.ok(ownedGames);
    }

    @GetMapping("/develop")
    @Operation(summary = "개발자용 보유 게임 목록 조회", description = "유저 번호로 검색")
    public ResponseEntity<List<OwnedGameListResponseDto>> getOwnedGamesDeveloper(
           Integer userId) {
        List<OwnedGameListResponseDto> ownedGames = ownedGameService.getOwnedGamesDeveloper(userId);
        return ResponseEntity.ok(ownedGames);
    }

}
