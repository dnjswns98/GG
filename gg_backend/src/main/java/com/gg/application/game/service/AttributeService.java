package com.gg.application.game.service;

import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.repository.AttributeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly=true)
@RequiredArgsConstructor
public class AttributeService {

    private final AttributeRepository attributeRepository;

    public List<AttributeResponseDto> getAttributes(AttributeType type) {
        return attributeRepository.findByType(type);
    }
}
