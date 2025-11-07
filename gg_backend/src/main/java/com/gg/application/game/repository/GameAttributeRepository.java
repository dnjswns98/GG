package com.gg.application.game.repository;

import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.GameAttribute;
import com.gg.application.game.entity.GameAttributeId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GameAttributeRepository extends JpaRepository<GameAttribute, GameAttributeId> {
    @Query("""
        select a.name
        from GameAttribute ga
        join ga.attribute a
        where ga.game.id = :gameId
        and a.type = :type
    """)
    List<String> findAttributeNamesByGameIdAndType(@Param("gameId") Long gameId, @Param("type") AttributeType type);
}
