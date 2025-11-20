package com.gg.common.query;

import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.QGame;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.core.types.dsl.NumberExpression;
import com.querydsl.jpa.JPAExpressions;
import org.springframework.stereotype.Component;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;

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

        BooleanExpression excludeDevelopers = excludeDeveloperIds();
        BooleanExpression combined = excludeTwoTags.or(badNamePredicate(game));
        if (excludeDevelopers != null) {
            combined = combined.or(excludeDevelopers);
        }
        return combined.not();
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

        BooleanExpression combined = excludeTwoTags.or(badNameExists);
        
        Integer[] excludedIds = getExcludedDeveloperIds();
        if (excludedIds != null && excludedIds.length > 0) {
            BooleanExpression excludeDevelopers = JPAExpressions
                    .selectOne()
                    .from(gameAttribute)
                    .join(gameAttribute.attribute, attribute)
                    .where(
                            gameAttribute.game.id.eq(outerGameId)
                                    .and(attribute.type.eq(AttributeType.developer))
                                    .and(attribute.id.in(excludedIds))
                    )
                    .exists();
            combined = combined.or(excludeDevelopers);
        }

        return combined.not();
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
                .or(g.gameName.containsIgnoreCase("av"))
                .or(g.gameName.containsIgnoreCase("fucker"))
                .or(g.gameName.containsIgnoreCase("헨타이"))
                .or(g.gameName.containsIgnoreCase("섹스"));
    }

    /** 🔹 제외할 developer attribute_id 목록 (직접 추가 가능) */
    private Integer[] getExcludedDeveloperIds() {
        // 여기에 제외할 developer attribute_id를 추가하세요
        return new Integer[]{
                // 예시: 12345, 67890
                104, 189, 1197, 1380, 1845, 1921, 2351, 2905, 3562, 5090, 5603, 5695,
                6035, 6708, 6728, 6964, 7047, 7173, 7371, 8594, 8781, 8950, 9675, 9864,
                9983, 10153, 11254, 11273, 11764, 12340, 12672, 13366, 13562, 13641,
                13845, 14130, 14339, 14730, 14956, 16267, 16618, 16743, 17178, 17288,
                17555, 18897, 19267, 19615, 19705, 20019, 20609, 20862, 22342, 22406,
                22451, 22715, 23617, 26803, 27265, 29035, 29246, 29679, 29860, 30046,
                30202, 30420, 31217, 31423, 31516, 32031, 33444, 34430, 35633, 35787,
                36372, 36745, 37481, 39084, 39828, 40059, 42321, 42363, 42882, 43395,
                43508, 43705, 44428, 45016, 45202, 45253, 45393, 46084, 46235, 46323,
                47342, 47943, 48041, 49017, 49087, 49819, 50239, 50765, 51104, 51305,
                51570, 51708, 51710, 51790, 52018, 52050, 52176, 52448, 54289, 54850,
                56561, 57272, 57560, 58927, 58976, 59537, 60433, 60601, 60853, 61201,
                61690, 61751, 61994, 62501, 62886, 64630, 64679, 64777, 64887, 65041,
                65071, 66316, 67485, 68115, 68897, 68935, 69099, 69433, 70075, 78674,
                147304, 8613, 21557, 615, 12359, 28006, 12482, 45759, 63780, 49145
        };
    }

    /** 🔹 developer attribute_id 필터링 조건 생성 */
    private BooleanExpression excludeDeveloperIds() {
        Integer[] excludedIds = getExcludedDeveloperIds();
        if (excludedIds == null || excludedIds.length == 0) {
            return null;
        }

        return game.id.in(
                JPAExpressions
                        .select(gameAttribute.game.id)
                        .from(gameAttribute)
                        .join(gameAttribute.attribute, attribute)
                        .where(
                                attribute.type.eq(AttributeType.developer)
                                        .and(attribute.id.in(excludedIds))
                        )
        );
    }
}
