package com.gg.application.game.controller;

import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.service.AttributeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/attribute")
@RequiredArgsConstructor
public class AttributeController {

    private final AttributeService attributeService;

    @GetMapping("/{type}")
    public ResponseEntity<List<AttributeResponseDto>> getAttributes(@PathVariable AttributeType type) {
        List<AttributeResponseDto> attributes = attributeService.getAttributes(type);
        return ResponseEntity.ok(attributes);
    }
}
