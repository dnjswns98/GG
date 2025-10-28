package com.gg.application.user.service;

import com.gg.application.game.entity.Game;
import com.gg.application.user.dto.response.likeGame;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.user.entity.LikeGames;
import com.gg.application.user.entity.LikeGamesId;
import com.gg.application.user.entity.Users;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.user.repository.likeGamesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class likeGamesService {

    private final likeGamesRepository likeGamesRepository;
    private final GameRepository gameRepository;
    private final UserRepository userRepository;

    /**
     * 사용자가 위시 리스트에 추가한 게임들의 정보 (헤더 이미지, 게임명, 카테고리 )
     *
     * @param userId 사용자 ID
     * @return 게임 정보를 담은 리스트
     *
     */
    public List<likeGame> getLikeGames(Long userId) {
        List<LikeGames> likeGamesList = likeGamesRepository.findAllByIdUserId(userId);
        List<likeGame> response = new ArrayList<>();
        for(LikeGames likeGames : likeGamesList){
            Long gameId = likeGames.getGame().getId();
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
     * @param userId 유저 아이디
     * @param gameId 게임 아이디
     *
     */
    public void deleteLikeGames(Long userId, Long gameId) {
        userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        gameRepository.findById(gameId).orElseThrow(() -> new RuntimeException("존재하지 않는 게임입니다."));
        
        LikeGamesId id = new LikeGamesId(userId, gameId);
        likeGamesRepository.deleteById(id);
    }

    /**
     * 사용자가 위시 리스트에 게임 추가
     *
     * @param userId 유저 아이디
     * @param gameId 게임 아이디
     *
     */
    public void addLikeGames(Long userId, Long gameId) {
        Users user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("존재하지 않는 유저입니다."));
        Game game = gameRepository.findById(gameId).orElseThrow(() -> new RuntimeException("존재하지 않는 게임입니다."));

        LikeGames likeGames = new LikeGames();
        likeGames.setId(new LikeGamesId(userId, gameId));
        likeGames.setUser(user);
        likeGames.setGame(game);
        
        likeGamesRepository.save(likeGames);
    }
}
