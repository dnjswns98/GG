package com.gg.application.auth.repository;

import com.gg.application.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AuthRepository extends JpaRepository<User, Integer> {

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value =
            "update users " +
                    "set refresh_token = :refreshToken " +
                    "where user_id = :userId", nativeQuery = true)
    int updateRefreshToken(@Param("userId") Integer userId, @Param("refreshToken") String refreshToken);

    @Query("""
    select u.userId       as userId,
           u.steamId      as steamId,
           u.userName     as userName,
           u.refreshToken as refreshToken
    from User u
    where u.userId = :userId
    """)
    Optional<ReissueProjection> findReissueByUserId(@Param("userId") Integer userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update User u set u.refreshToken = null where u.userId = :userId")
    int clearRefreshTokenByUserId(@Param("userId") Integer userId);

    interface LoginProjection {
        Integer getUserId();
        Long getSteamId();
        String getUserName();
        boolean getTagFilterEnabled();
    }

    interface ReissueProjection {
        Integer getUserId();
        Long getSteamId();
        String getUserName();
        String getRefreshToken();
    }
}
