package com.gg.application.user.repository;

import com.gg.application.user.entity.LikeGame;
import com.gg.application.user.entity.LikeGamesId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface likeGamesRepository extends JpaRepository<LikeGame, LikeGamesId> {
    List<LikeGame> findAllByUserId(Long userId);
}

