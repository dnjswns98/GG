package com.gg.common.query;

import com.gg.application.game.entity.QGame;
import com.gg.application.game.entity.QGameAttribute;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.JPAExpressions;
import org.springframework.context.annotation.Configuration;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;

@Configuration
public class GameFilterPredicates {

    // 128661, 128634, 128708 모두 가진 게임을 제외
    public BooleanExpression excludeGamesHavingAllThreeTags(Boolean applyFilter) {
        if (Boolean.FALSE.equals(applyFilter)) return null;

        return JPAExpressions
                .selectOne()
                .from(gameAttribute)
                .where(
                        gameAttribute.game.id.eq(game.id) // 외부 쿼리와 상관 서브쿼리
                                .and(gameAttribute.attribute.id.in(128661, 128634, 128708))
                )
                .groupBy(gameAttribute.game.id) // ★ 게임 단위로 그룹핑
                .having(gameAttribute.attribute.id.countDistinct().eq(2L)) // ★ Long 비교
                .notExists(); // 세 태그 모두 가진 경우가 존재하지 않아야 함 → 제외
    }
}
