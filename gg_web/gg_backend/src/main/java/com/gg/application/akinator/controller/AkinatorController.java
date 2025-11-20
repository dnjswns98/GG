package com.gg.application.akinator.controller;

import com.gg.application.akinator.dto.request.UserAnswerRequestDto;
import com.gg.application.akinator.dto.response.AkinatorResultDto;
import com.gg.application.akinator.service.AkinatorService;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;


@RestController
@RequestMapping("/api/akinator")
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

    @PostMapping("/answers")
    public ResponseEntity<?> saveAllAnswers(
            @AuthenticationPrincipal CustomUserDetails customUserDetails,
            @RequestBody List<UserAnswerRequestDto> answers
    ) {
        try{
            AkinatorResultDto result = akinatorService.saveUserAnswers(
                    customUserDetails.getUserId(), 
                    answers
            );
            return ResponseEntity.ok(result);
        }catch (Exception e){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }
}
