package com.gg.application.user.controller;

import com.gg.application.user.service.OwnedGameService;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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

    @PostMapping("/{steamId}")
    public ResponseEntity<Void> syncOwnedGameDeveloper(@PathVariable Long steamId, Integer userId) {
        ownedGameService.syncOwnedGamesDevelopers(steamId, userId);
        return ResponseEntity.ok().build();
    }
}
