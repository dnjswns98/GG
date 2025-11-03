package com.gg.application.akinator.controller;

import com.gg.application.akinator.dto.response.QuestionListDto;
import com.gg.application.akinator.entity.Questions;
import com.gg.application.akinator.entity.UserAnswers;
import com.gg.application.akinator.service.AkinatorService;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController("/api/akinator")
@RequiredArgsConstructor
public class AkinatorController {

    private final AkinatorService akinatorService;

    @PostMapping("/question")
    public ResponseEntity<?> Question(@AuthenticationPrincipal CustomUserDetails customUserDetails) {
        try{
            return ResponseEntity.ok().body(akinatorService.getQuestions(customUserDetails.getUserId()));
        }catch(Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }

    }

    @GetMapping("/answer")
    public ResponseEntity Answer(@AuthenticationPrincipal CustomUserDetails customUserDetails, @RequestParam int answerId) {
        try{
            akinatorService.saveUserAnswer(customUserDetails.getUserId(),answerId);
            return ResponseEntity.ok().build();
        }catch (Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }
}
