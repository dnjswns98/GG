package com.gg.application.user.repository;

import com.gg.application.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Integer> {
    Optional<User> findBySteamId(Long steamId);

    Optional<User> findBySteamIdAndIsDeletedFalse(Long steamId);

    Boolean findTagFilterEnabledByUserId(Integer userId);
}
