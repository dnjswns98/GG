package com.gg.application.user.controller;

import com.gg.application.user.dto.request.UserTagFilterRequestDto;
import com.gg.application.user.dto.response.UserAvatarResponseDto;
import com.gg.application.user.dto.response.UserSummaryResponseDto;
import com.gg.application.user.dto.response.UserTagFilterResponseDto;
import com.gg.application.user.service.UserService;
import com.gg.config.security.CustomUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @DeleteMapping("/")
    public ResponseEntity<Void> deleteUser(@AuthenticationPrincipal CustomUserDetails user) {
        if (user == null) {
            return ResponseEntity.status(401).build();
        }
        userService.deleteUser(user.getUserId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/summary")
    public ResponseEntity<UserSummaryResponseDto> getSummary(
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();

        UserSummaryResponseDto dto = userService.getSummary(user.getUserId());
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/tag")
    public ResponseEntity<UserTagFilterResponseDto> getTagFilter(
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        UserTagFilterResponseDto dto = userService.getUserTagFilter(user);
        return ResponseEntity.ok(dto);
    }

    @PatchMapping("/tag")
    public ResponseEntity<UserTagFilterResponseDto> updateTagFilter(
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody UserTagFilterRequestDto request
    ) {
        UserTagFilterResponseDto dto = userService.updateUserTagFilter(user, request.getEnabled());
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/avatar")
    public ResponseEntity<UserAvatarResponseDto> getAvatar(
            @AuthenticationPrincipal CustomUserDetails user
    ) {
        if (user == null) return ResponseEntity.status(401).build();

        UserAvatarResponseDto dto = userService.getAvatar(user.getUserId());
        return ResponseEntity.ok(dto);
    }
}
