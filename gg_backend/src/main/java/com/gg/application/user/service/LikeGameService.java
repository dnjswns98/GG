package com.gg.application.user.service;

import com.gg.application.game.dto.request.GameListRequestDto;
import com.gg.application.user.dto.response.LikeGameResponseDto;
import com.gg.application.game.repository.GameRepository;
import com.gg.application.game.service.GameCacheService;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.user.repository.LikeGameRepository;
import com.gg.config.security.CustomUserDetails;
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
    private final GameCacheService gameCacheService;

    /**
     * 사용자가 위시 리스트에 추가한 게임들의 정보 (필터링 적용)
     *
     * @param userDetails 사용자 정보
     * @param req 필터 조건
     * @return 게임 정보를 담은 리스트
     */
    @Transactional(readOnly = true)
    public List<LikeGameResponseDto> getLikeGames(CustomUserDetails userDetails, GameListRequestDto req) {
        // 검색어 길이 검증
        if (req != null && req.getQ() != null && req.getQ().length() > 50) {
            throw new IllegalArgumentException("검색어는 50자 이하여야 합니다.");
        }
        
        Integer userId = userDetails.getUserId();

        // 필터 적용 여부 확인
        boolean applyFilter = shouldApplyTagFilter(userDetails);

        return likeGameRepository.searchLikeGames(userId, req, applyFilter);
    }

    private boolean shouldApplyTagFilter(CustomUserDetails user) {
        if (user == null) return true;
        Boolean enabled = gameCacheService.getTagFilterEnabled(user.getUserId());
        return enabled != null ? enabled : true;
    }

    /**
     * 사용자가 위시 리스트에서 게임 제거
     *
     * @param userId 유저 아이디
     * @param gameId 게임 아이디
     *
     */
    public void deleteLikeGames(Integer userId, Long gameId) {
        // 존재 여부만 확인 (엔티티 전체 조회 불필요)
        if (!userRepository.existsById(userId)) {
            throw new RuntimeException("존재하지 않는 유저입니다.");
        }
        if (!gameRepository.existsById(gameId)) {
            throw new RuntimeException("존재하지 않는 게임입니다.");
        }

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
        // 존재 여부만 확인 (엔티티 전체 조회 불필요)
        if (!userRepository.existsById(userId)) {
            throw new RuntimeException("존재하지 않는 유저입니다.");
        }
        if (!gameRepository.existsById(gameId)) {
            throw new RuntimeException("존재하지 않는 게임입니다.");
        }

        log.debug("userid : {}, gameId : {}", userId, gameId);

        // 단일 쿼리로 like_games 추가와 like_count 증가를 원자적으로 처리
        likeGameRepository.insertIfNotExists(userId, gameId);
    }
}
