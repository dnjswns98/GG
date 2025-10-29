package com.gg.application.akinator.controller;

import com.gg.application.akinator.dto.response.QuestionListDto;
import com.gg.application.akinator.entity.Questions;
import com.gg.application.akinator.service.AkinatorService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;


@RestController("/akinator")
@RequiredArgsConstructor
public class AkinatorController {

    private final AkinatorService akinatorService;

    @PostMapping("/ask")
    public ResponseEntity<QuestionListDto> askAkinator(@RequestParam int sequence) {
        return ResponseEntity.ok().body(akinatorService.getQuestions(sequence));
    }

//    @GetMapping("/result")
//    public ResponseEntity akinatorResult() {
//        try{
//            return ResponseEntity.ok().body(akinatorService.getQuestions());
//        }catch (Exception e){
//            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
//        }
//    }
}
