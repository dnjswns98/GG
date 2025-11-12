package com.gg.application.user.service;

import com.gg.application.game.entity.AttributeType;
import com.gg.application.game.entity.Game;
import com.gg.application.game.repository.GameAttributeRepository;
import com.gg.application.user.dto.response.LikeGameResponseDto;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.entity.LikeGame;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.user.repository.LikeGameRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class LikeGameService {

    private final LikeGameRepository likeGameRepository;
    private final GameRepository gameRepository;
    private final UserRepository userRepository;
    private final GameAttributeRepository gameAttributeRepository;

    /**
     * 사용자가 위시 리스트에 추가한 게임들의 정보 (헤더 이미지, 게임명, 카테고리 )
     *
     * @param userId 사용자 ID
     * @return 게임 정보를 담은 리스트
     *
     */
    @Transactional(readOnly = true)
    public List<LikeGameResponseDto> getLikeGames(Integer userId) {
        List<LikeGame> likeGamesList = likeGameRepository.findAllByUser_UserIdWithGame(userId);

        return likeGamesList.stream()
                .map(likeGame -> {
                    Game game = likeGame.getGame();

                    // 장르 조회
                    List<String> genres = gameAttributeRepository.findAttributeNamesByGameIdAndType(game.getId(), AttributeType.genre);

                    Float avgRating = gameRepository.findAvgRatingByGameId(game.getId());

                    return LikeGameResponseDto.builder()
                            .gameId(game.getId())
                            .gameName(game.getGameName())
                            .gameInitialPrice(game.getGameInitialPrice())
                            .gameDiscount(game.getGameDiscount())
                            .gameFinalPrice(game.getGameFinalPrice())
                            .rating(avgRating)
                            .headerImage(game.getHeaderImage())
                            .genres(genres)
                            .build();
                })
                .toList();
    }

    /**
     * 사용자가 위시 리스트에서 게임 제거
     *
     * @param userId 유저 아이디
     * @param gameId 게임 아이디
     *
     */
    public void deleteLikeGames(Integer userId, Long gameId) {
        userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        gameRepository.findById(gameId).orElseThrow(() -> new RuntimeException("존재하지 않는 게임입니다."));

        // 단일 쿼리로 like_games 삭제와 like_count 감소를 원자적으로 처리
        likeGameRepository.deleteByIds(userId, gameId);
    }

    /**
     * 사용자가 위시 리스트에 게임 추가
     *
     * @param userId 유저 아이디
     * @param gameId 게임 아이디
     *
     */
    public void addLikeGames(Integer userId, Long gameId) {
        userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        gameRepository.findById(gameId).orElseThrow(()-> new RuntimeException("존재하지 않는 게임입니다."));

        log.debug("userid : {}, gameId : {}", userId, gameId);

        // 단일 쿼리로 like_games 추가와 like_count 증가를 원자적으로 처리
        likeGameRepository.insertIfNotExists(userId, gameId);
    }
}
