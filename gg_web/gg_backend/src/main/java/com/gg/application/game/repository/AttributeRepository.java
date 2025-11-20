package com.gg.application.game.repository;

import com.gg.application.game.dto.response.AttributeResponseDto;
import com.gg.application.game.entity.Attribute;
import com.gg.application.game.entity.AttributeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface AttributeRepository extends JpaRepository<Attribute, Integer> {

    @Query("select " +
            "new com.gg.application.game.dto.response.AttributeResponseDto(a.id, a.name) " +
            "from Attribute a " +
            "where a.type = :type")
    List<AttributeResponseDto> findByType(@Param("type") AttributeType type);
}
