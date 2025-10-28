package com.gg.application.game.repository;

import com.gg.application.game.dto.response.GameResponseDto;
import com.gg.application.game.entity.QGame;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

import static com.gg.application.game.entity.QGame.game;
import static com.gg.application.game.entity.QGameAttribute.gameAttribute;
import static com.gg.application.game.entity.QAttribute.attribute;


@Repository
@Transactional(readOnly=true)
@RequiredArgsConstructor
public class GameRepositoryImpl implements GameRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    @Override
    public Optional<GameResponseDto> findGameBase(long gameId) {
        GameResponseDto dto = queryFactory
                .select(Projections.fields(GameResponseDto.class,
                        game.id.as("gameId"),
                        game.gameName.as("gameName"),
                        game.releaseDate.as("releaseDate"),
                        game.gameInitialPrice.as("gameInitialPrice"),
                        game.gameDiscount.as("gameDiscount"),
                        game.gameFinalPrice.as("gameFinalPrice"),
                        game.gameDescription.as("gameDescription"),
                        game.positive.as("positive"),
                        game.negative.as("negative"),
                        game.isWindow.as("isWindow"),
                        game.isMac.as("isMac"),
                        game.isLinux.as("isLinux"),
                        game.averagePlaytime2weeks.as("averagePlaytime2weeks"),
                        game.averagePlaytimeForever.as("averagePlaytimeForever"),
                        game.peakCcu.as("peakCcu"),
                        game.rating.as("rating"),
                        game.likeCount.as("likeCount")
                ))
                .from(game)
                .where(game.id.eq(gameId))
                .fetchOne();

        return Optional.ofNullable(dto);
    }

    @Override
    public List<Tuple> findAttributes(long gameId) {
        return queryFactory
                .select(attribute.type, attribute.name)
                .from(gameAttribute)
                .join(gameAttribute.attribute, attribute)
                .where(gameAttribute.id.gameId.eq(gameId))
                .fetch();
    }
}
