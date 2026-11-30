package com.schoolmanagement.auth;

import com.schoolmanagement.user.Role;
import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
    public record RefreshRequest(@NotBlank String refreshToken) {}
    public record UserInfo(Long id, String name, String username, Role role, Long profileId) {}
    public record LoginResponse(String accessToken, String refreshToken, long expiresIn, UserInfo user) {}
}
