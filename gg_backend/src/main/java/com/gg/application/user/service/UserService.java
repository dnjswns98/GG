package com.gg.application.user.service;

import com.gg.application.review.repository.ReviewHelpfulRepository;
import com.gg.application.review.repository.ReviewRepository;
import com.gg.application.user.dto.response.UserAvatarResponseDto;
import com.gg.application.user.dto.response.UserSummaryResponseDto;
import com.gg.application.user.dto.response.UserTagFilterResponseDto;
import com.gg.application.user.entity.User;
import com.gg.application.user.repository.OwnedGameRepository;
import com.gg.application.user.repository.UserRepository;
import com.gg.application.game.service.GameCacheService;
import com.gg.config.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.json.simple.JSONArray;
import org.json.simple.JSONObject;
import org.json.simple.parser.JSONParser;
import org.json.simple.parser.ParseException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final ReviewRepository reviewRepository;
    private final ReviewHelpfulRepository reviewHelpfulRepository;
    private final OwnedGameRepository ownedGameRepository;
    private final GameCacheService gameCacheService;

    @Value("${steam.api.key}")
    private String steamApiKey;

    private static final String PLAYER_SUMMARIES_BASE_URL = "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/";

    /**
     * 유저가 존재하면 반환 / 삭제된 계정이면 복구 / 없으면 Steam API로 이름 가져와 신규 생성 후 저장
     */
    @Transactional
    public User findOrCreateBySteamId(Long steamId) throws IOException, ParseException {
        String[] userDetails = getUserNameAndAvatarFromSteam(steamId);
        String name = userDetails[0];
        String avatarUrl = userDetails[1];

        Optional<User> existing = userRepository.findBySteamId(steamId);
        if (existing.isPresent()) {
            User user = existing.get();

            if (user.isDeleted()) {
                // 삭제된 계정이면 복구 + 정보 갱신
                user.reactivate(name, avatarUrl);
            } else {
                // 활성 계정이면 닉네임과 아바타 갱신
                user.updateUserName(name);
                user.updateAvatarUrl(avatarUrl);
            }
            return userRepository.save(user);
        }

        // 신규 생성
        return userRepository.save(
                User.builder()
                        .steamId(steamId)
                        .userName(userDetails[0])
                        .avatarUrl(userDetails[1])
                        .tag(true)
                        .build()
        );
    }

    /**
     * Steam API에서 유저 이름 가져오기
     */
    @Transactional(readOnly = true)
    public String[] getUserNameAndAvatarFromSteam(Long steamId) throws IOException, ParseException {
        String urlStr = PLAYER_SUMMARIES_BASE_URL
                + "?key=" + steamApiKey
                + "&steamids=" + steamId;

        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setRequestProperty("Content-type", "application/json");

        boolean ok = conn.getResponseCode() >= 200 && conn.getResponseCode() <= 299;
        String json = read(conn, ok);
        conn.disconnect();

        JSONObject response = (JSONObject) ((JSONObject) new JSONParser().parse(json)).get("response");
        JSONArray players = (JSONArray) response.get("players");

        if (players == null || players.isEmpty()) {
            throw new IllegalStateException("Steam user not found: " + steamId);
        }

        JSONObject player = (JSONObject) players.get(0);
        String userName = String.valueOf(player.get("personaname"));
        String avatarUrl = String.valueOf(player.get("avatarfull")); // 아바타 URL

        return new String[]{userName, avatarUrl};
    }

    private static String read(HttpURLConnection conn, boolean ok) throws IOException {
        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(ok ? conn.getInputStream() : conn.getErrorStream()))) {
            StringBuilder sb = new StringBuilder();
            String line; while ((line = br.readLine()) != null) sb.append(line);
            return sb.toString();
        }
    }

    @Transactional
    public void deleteUser(Integer userId) {
        var user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user not found: " + userId));

        if (user.isDeleted()) {
            return; // 이미 삭제 처리된 경우 멱등성 유지
        }

        user.softDelete();
    }

    @Transactional(readOnly = true)
    public UserSummaryResponseDto getSummary(Integer userId) {
        long reviewCount = reviewRepository.countByUser_UserId(userId);
        long totalHelpful = reviewHelpfulRepository.countAllHelpfulReceivedByUser(userId);

        // 보유 장르 비율
        List<Object[]> genreRows = ownedGameRepository.findOwnedGenreCounts(userId);
        long total = genreRows.stream()
                .mapToLong(r -> ((Number) r[1]).longValue())
                .sum();

        List<UserSummaryResponseDto.GenreRatio> ratios = genreRows.stream()
                .map(r -> {
                    String genre = (String) r[0];
                    long cnt = ((Number) r[1]).longValue(); // 장르에 해당하는 게임 수

                    // 장르별 총 플레이타임
                    long totalPlaytimeInMinutes = ((Number) r[2]).longValue();
                    Float totalPlaytime = Math.round((totalPlaytimeInMinutes / 60.0f) * 10.0f) / 10.0f;

                    // 최근 2주간 플레이한 장르별 플레이타임
                    long recentPlaytimeInMinutes = ((Number) r[3]).longValue();
                    Float recentPlaytime = Math.round((recentPlaytimeInMinutes / 60.0f) * 10.0f) / 10.0f;

                    double ratio = (total == 0) ? 0.0 : Math.round((cnt * 1000.0 / total)) / 10.0;
                    return UserSummaryResponseDto.GenreRatio.builder()
                            .genre(genre)
                            .ratio(ratio)
                            .totalPlaytime(totalPlaytime)
                            .recentPlaytime(recentPlaytime)
                            .build();
                })
                .toList();

        return UserSummaryResponseDto.builder()
                .reviewCount(reviewCount)
                .totalHelpfulCount(totalHelpful)
                .ownedGenreRatio(ratios)
                .build();
    }

    @Transactional(readOnly = true)
    public UserTagFilterResponseDto getUserTagFilter(CustomUserDetails user) {
        if (user == null) {
            return new UserTagFilterResponseDto(true);
        }
        // Redis 캐시에서 조회
        Boolean enabled = gameCacheService.getTagFilterEnabled(user.getUserId());
        return UserTagFilterResponseDto.builder().enabled(enabled != null ? enabled : true).build();
    }

    public UserTagFilterResponseDto updateUserTagFilter(CustomUserDetails user, boolean enabled) {
        userRepository.updateTagFilterEnabledByUserId(user.getUserId(), enabled);
        
        // 트랜잭션 커밋 후에 캐시 업데이트 (즉시 반영 보장)
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    // 캐시 무효화 및 업데이트
                    gameCacheService.invalidateTagFilterEnabled(user.getUserId());
                    gameCacheService.setTagFilterEnabled(user.getUserId(), enabled);
                    // 필터 설정 변경 시 게임 목록 count 캐시 무효화 (applyFilter 값이 변경되므로)
                    gameCacheService.invalidateAllCountCache();
                }
            });
        } else {
            // 트랜잭션이 없으면 즉시 업데이트
            gameCacheService.invalidateTagFilterEnabled(user.getUserId());
            gameCacheService.setTagFilterEnabled(user.getUserId(), enabled);
            gameCacheService.invalidateAllCountCache();
        }
        
        return UserTagFilterResponseDto.builder().enabled(enabled).build();
    }

    @Transactional(readOnly = true)
    public UserAvatarResponseDto getAvatar(Integer userId) {
        String avatarUrl = userRepository.findAvatarUrlByUserId(userId);
        return new UserAvatarResponseDto(avatarUrl);
    }
}
