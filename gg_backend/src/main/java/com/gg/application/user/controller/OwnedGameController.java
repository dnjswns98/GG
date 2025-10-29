package com.gg.application.user.controller;

import com.gg.application.user.dto.response.OwnedGameListResponseDto;
import com.gg.application.user.service.OwnedGameService;
import com.gg.config.security.CustomUserDetails;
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
    public ResponseEntity<Void> syncOwnedGame(@AuthenticationPrincipal CustomUserDetails userDetails) {
        ownedGameService.syncOwnedGames(userDetails);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/develop")
    public ResponseEntity<Void> syncOwnedGameDeveloper(Long steamId, Integer userId) {
        ownedGameService.syncOwnedGamesDevelopers(steamId, userId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/")
    public ResponseEntity<List<OwnedGameListResponseDto>> getOwnedGames(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<OwnedGameListResponseDto> ownedGames = ownedGameService.getOwnedGames(userDetails);
        return ResponseEntity.ok(ownedGames);
    }

    @GetMapping("/develop")
    public ResponseEntity<List<OwnedGameListResponseDto>> getOwnedGamesDeveloper(
           Integer userId) {
        List<OwnedGameListResponseDto> ownedGames = ownedGameService.getOwnedGamesDeveloper(userId);
        return ResponseEntity.ok(ownedGames);
    }

}
