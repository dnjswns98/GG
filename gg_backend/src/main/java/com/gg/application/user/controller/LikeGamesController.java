package com.gg.application.user.controller;

import com.gg.application.user.dto.response.LikeGameResponseDto;
import com.gg.application.user.service.LikeGameService;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
public class LikeGamesController {

    private final LikeGameService LikeGameService;

    @GetMapping("/me")
    public ResponseEntity<List<LikeGameResponseDto>> getLikeGames(@AuthenticationPrincipal CustomUserDetails customUserDetails) {
        try {
            List<LikeGameResponseDto> games = LikeGameService.getLikeGames(customUserDetails.getUserId());
            return ResponseEntity.ok(games);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(null);
        }
    }

    @PostMapping("/me")
    public ResponseEntity addLikeGames(@AuthenticationPrincipal CustomUserDetails customUserDetails, @RequestParam Long gameId){
        try{
            LikeGameService.addLikeGames(customUserDetails.getUserId(), gameId);
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }

    @DeleteMapping("/me/{gameId}")
    public ResponseEntity deleteLikeGames(@AuthenticationPrincipal CustomUserDetails customUserDetails , @PathVariable Long gameId){
        try{
            LikeGameService.deleteLikeGames(customUserDetails.getUserId(), gameId);
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return  ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }
}
