package com.gg.application.user.repository;

import com.gg.application.user.entity.Users;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<Users, Long> {
    Optional<Users> findBySteamId(Long steamId);

    Optional<Users> findBySteamIdAndIsDeletedFalse(Long steamId);
}
