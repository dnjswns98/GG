package com.gg.application.user.repository;

import com.gg.application.user.entity.LikeGames;
import com.gg.application.user.entity.LikeGamesId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface likeGamesRepository extends JpaRepository<LikeGames, LikeGamesId> {

    List<LikeGames> findAllByIdUserId(Long userId);

}
