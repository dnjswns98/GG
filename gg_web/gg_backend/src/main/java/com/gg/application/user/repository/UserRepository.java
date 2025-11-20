package com.gg.application.user.repository;

import com.gg.application.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Integer> {
    Optional<User> findBySteamId(Long steamId);

    Optional<User> findBySteamIdAndIsDeletedFalse(Long steamId);

    @Query("select u.tagFilterEnabled from User u where u.userId = :userId")
    Optional<Boolean> findTagFilterEnabledByUserId(@Param("userId") Integer userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update User u set u.tagFilterEnabled = :enabled where u.userId = :userId")
    int updateTagFilterEnabledByUserId(@Param("userId") Integer userId, @Param("enabled") boolean enabled);

    @Query("select u.avatarUrl from User u where u.userId = :userId")
    String findAvatarUrlByUserId(@Param("userId") Integer userId);
}
