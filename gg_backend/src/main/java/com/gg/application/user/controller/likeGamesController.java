package com.gg.application.user.controller;

import com.gg.application.game.entity.Game;
import com.gg.application.user.dto.response.likeGame;
import com.gg.application.user.entity.likeGames;
import com.gg.application.user.service.likeGamesService;
import com.gg.config.security.CustomUserDetails;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Controller
@RequestMapping("/wishlist")
public class likeGamesController {
    likeGamesService likeGamesService = new likeGamesService();

    @GetMapping("/me")
    public ResponseEntity<List<likeGame>> getLikeGames(CustomUserDetails customUserDetails) {
        try {
            List<likeGame> games = likeGamesService.getLikeGames(customUserDetails.getUserId());
            return ResponseEntity.ok(games);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(null);
        }
    }

    @PostMapping("/me")
    public ResponseEntity addLikeGames(CustomUserDetails customUserDetails, @RequestParam Long gameId){
        try{
            likeGamesService.addLikeGames(new likeGames(customUserDetails.getUserId(), gameId));
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }

    @DeleteMapping("/me/{gameId}")
    public ResponseEntity deleteLikeGames(CustomUserDetails customUserDetails , @PathVariable Long gameId){
        try{
            likeGamesService.deleteLikeGames(new likeGames(customUserDetails.getUserId(), gameId));
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return  ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }
}
