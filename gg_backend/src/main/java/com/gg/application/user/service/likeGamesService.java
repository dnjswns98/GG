package com.gg.application.user.service;

import com.gg.application.game.entity.Game;
import com.gg.application.user.dto.response.likeGame;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.entity.likeGames;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.user.repository.likeGamesRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class likeGamesService {

    private likeGamesRepository likeGamesRepository;
    private GameRepository gameRepository;
    private UserRepository userRepository;

    /**
     * 사용자가 위시 리스트에 추가한 게임들의 정보 (헤더 이미지, 게임명, 카테고리 )
     *
     * @param userId 사용자 ID
     * @return 게임 정보를 담은 리스트
     *
     */
    public List<likeGame> getLikeGames(Long userId) {
        List<likeGames> likeGamesList = likeGamesRepository.findAllByUserId(userId);
        List<likeGame> response = new ArrayList<>();
        for(likeGames likeGames : likeGamesList){
            Long gameId = likeGames.getGameId();
            Game game = gameRepository.getById(gameId);

            response.add(
                    likeGame.builder()
                            .gameId(gameId)
                            .gameName(game.getGameName())
                            .headerImage(game.getHeaderImage())
                            .build()
            );
        }
        return response;
    }

    /**
     * 사용자가 위시 리스트에서 게임 제거
     *
     * @param likeGames 유저 아이디, 게임 아이디를 프로퍼티로 갖는다.
     *
     */
    public void deleteLikeGames(likeGames likeGames) {
        Long userId = likeGames.getUserId();
        Long gameId = likeGames.getGameId();

        userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        gameRepository.findById(gameId).orElseThrow(() -> new RuntimeException("존재하지 않는 게임입니다."));
        likeGamesRepository.delete(likeGames);
    }

    /**
     * 사용자가 위시 리스트에 게임 추가
     *
     * @param likeGames 유저 아이디, 게임 아이디를 프로퍼티로 갖는다.
     *
     */
    public void addLikeGames(likeGames likeGames) {
        Long userId = likeGames.getUserId();
        Long gameId = likeGames.getGameId();

        userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        gameRepository.findById(gameId).orElseThrow(() -> new RuntimeException("존재하지 않는 게임입니다."));

        likeGamesRepository.save(new likeGames(userId, gameId));
    }
}
