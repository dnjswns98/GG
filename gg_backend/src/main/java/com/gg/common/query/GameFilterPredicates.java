package com.gg.common.query;

import com.gg.application.game.entity.QGame;
import com.gg.application.game.entity.QGameAttribute;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import org.springframework.context.annotation.Configuration;
import org.springframework.stereotype.Component;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;

@Component
public class GameFilterPredicates {

    // 128661, 128634, 128708 모두 가진 게임을 제외
    public BooleanExpression excludeGamesHavingAllThreeTags(Boolean applyFilter) {
        if (Boolean.FALSE.equals(applyFilter)) return null;

        BooleanExpression excludeTwoTags = JPAExpressions
                .selectOne()
                .from(gameAttribute)
                .where(
                        gameAttribute.game.id.eq(game.id) // 외부 쿼리와 상관 서브쿼리
                                .and(gameAttribute.attribute.id.in(128661, 128634, 128708))
                )
                .groupBy(gameAttribute.game.id) // ★ 게임 단위로 그룹핑
                .having(gameAttribute.attribute.id.countDistinct().eq(2L)) // ★ Long 비교
                .exists();

        BooleanExpression nameContainsBadWords =
                game.gameName.containsIgnoreCase("sex")
                        .or(game.gameName.containsIgnoreCase("hentai"))
                        .or(game.gameName.containsIgnoreCase("ero"))
                        .or(game.gameName.containsIgnoreCase("girl"));

        return excludeTwoTags.or(nameContainsBadWords).not();
    }

    /** 외부 FROM이 Review 등이고, 게임 id 경로만 있을 때 사용 */
    public BooleanExpression excludeGamesHavingAllThreeTagsOn(NumberExpression<Long> outerGameId, Boolean applyFilter) {
        if (Boolean.FALSE.equals(applyFilter)) return null;

        BooleanExpression excludeTwoTags = JPAExpressions
                .selectOne()
                .from(gameAttribute)
                .where(
                        gameAttribute.game.id.eq(outerGameId) // ★ r.game.id와 상관
                                .and(gameAttribute.attribute.id.in(128661L, 128634L, 128708L))
                )
                .groupBy(gameAttribute.game.id)
                .having(gameAttribute.attribute.id.countDistinct().eq(2L))
                .exists();

        BooleanExpression nameMatches = JPAExpressions
                .selectOne()
                .from(game)
                .where(
                        game.id.eq(outerGameId)
                                .and(
                                        game.gameName.containsIgnoreCase("sex")
                                                .or(game.gameName.containsIgnoreCase("hentai"))
                                                .or(game.gameName.containsIgnoreCase("ero"))
                                                .or(game.gameName.containsIgnoreCase("girl"))
                                                .or(game.gameName.containsIgnoreCase("pretty"))
                                )
                )
                .exists();

        return excludeTwoTags.or(nameMatches).not();
    }
}
