package com.gg.application.auth.repository;

import com.gg.application.user.entity.Users;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AuthRepository extends JpaRepository<Users, Long> {

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value =
            "update users " +
                    "set refresh_token = :refreshToken " +
                    "where user_id = :userId", nativeQuery = true)
    int updateRefreshToken(@Param("userId") Long userId, @Param("refreshToken") String refreshToken);

    @Query("""
    select u.userId       as userId,
           u.steamId      as steamId,
           u.userName     as userName,
           u.refreshToken as refreshToken
    from Users u
    where u.userId = :userId
    """)
    Optional<ReissueProjection> findReissueByUserId(@Param("userId") Long userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value =
            "update users " +
                    "set refresh_token = NULL " +
                    "where u.userId = :userId", nativeQuery = true)
    int clearRefreshTokenByUserId(@Param("userId") Long userId);

    interface LoginProjection {
        Long getUserId();
        Long getSteamId();
        String getUserName();
    }

    interface ReissueProjection {
        Long getUserId();
        Long getSteamId();
        String getUserName();
        String getRefreshToken();
    }
}
