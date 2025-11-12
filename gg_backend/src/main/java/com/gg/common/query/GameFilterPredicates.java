package com.gg.common.query;

import com.gg.application.game.entity.QGame;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import org.springframework.stereotype.Component;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;

@Component
public class GameFilterPredicates {

    // 128661, 128634, 128708 모두 가진 게임을 제외
    // 최적화: 상관 서브쿼리를 IN 서브쿼리로 변경하여 성능 개선
    public BooleanExpression excludeGamesHavingAllThreeTags(Boolean applyFilter) {
        if (Boolean.FALSE.equals(applyFilter)) return null;

        // IN 서브쿼리를 사용하여 성능 최적화
        // 상관 서브쿼리 대신 비상관 서브쿼리로 변경하여 한 번만 실행
        BooleanExpression excludeTwoTags = game.id.in(
                JPAExpressions
                        .select(gameAttribute.game.id)
                        .from(gameAttribute)
                        .where(gameAttribute.attribute.id.in(128661, 128634, 128708))
                        .groupBy(gameAttribute.game.id)
                        .having(gameAttribute.attribute.id.countDistinct().eq(2L))
        );

        return excludeTwoTags.or(badNamePredicate(game)).not();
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

        BooleanExpression badNameExists = JPAExpressions
                .selectOne()
                .from(game)
                .where(game.id.eq(outerGameId).and(badNamePredicate(game)))
                .exists();

        return excludeTwoTags.or(badNameExists).not();
    }

    /** 🔹 금칙어 조건 생성 공용 메서드 */
    private BooleanExpression badNamePredicate(QGame g) {
        return g.gameName.containsIgnoreCase("sex")
                .or(g.gameName.containsIgnoreCase("hentai"))
                .or(g.gameName.containsIgnoreCase("ero"))
                .or(g.gameName.containsIgnoreCase("girl"))
                .or(g.gameName.containsIgnoreCase("pretty"))
                .or(g.gameName.containsIgnoreCase("dominatrixes"))
                .or(g.gameName.containsIgnoreCase("live2d"))
                .or(g.gameName.containsIgnoreCase("playtest"))
                .or(g.gameName.containsIgnoreCase("av"));
    }
}
