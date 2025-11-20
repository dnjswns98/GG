package com.gg.application.user.controller;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.user.dto.response.LikeGameResponseDto;
import com.gg.application.user.service.LikeGameService;
import com.gg.config.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
public class LikeGamesController {

    private final LikeGameService likeGameService;

    @GetMapping("/me")
    @Operation(summary = "위시 리스트 조회", description = "필터링 지원 (정렬 없음)")
    public ResponseEntity<List<LikeGameResponseDto>> getLikeGames(
            @ParameterObject GameListRequestDto req,
            @AuthenticationPrincipal CustomUserDetails customUserDetails) {
        List<LikeGameResponseDto> games = likeGameService.getLikeGames(customUserDetails, req);
        return ResponseEntity.ok(games);
    }

    @PostMapping("/me")
    public ResponseEntity addLikeGames(@AuthenticationPrincipal CustomUserDetails customUserDetails, @RequestParam Long gameId){
        try{
            likeGameService.addLikeGames(customUserDetails.getUserId(), gameId);
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }

    @DeleteMapping("/me/{gameId}")
    public ResponseEntity deleteLikeGames(@AuthenticationPrincipal CustomUserDetails customUserDetails , @PathVariable Long gameId){
        try{
            likeGameService.deleteLikeGames(customUserDetails.getUserId(), gameId);
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return  ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }
}
