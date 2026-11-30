package com.schoolmanagement.auth;

import com.schoolmanagement.auth.AuthDtos.*;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.user.UserRepository;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService auth;
    private final UserRepository users;

    public AuthController(AuthService auth, UserRepository users) {
        this.auth = auth;
        this.users = users;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return auth.login(req.username().trim(), req.password());
    }

    @PostMapping("/refresh")
    public LoginResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return auth.refresh(req.refreshToken());
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@Valid @RequestBody RefreshRequest req) {
        auth.logout(req.refreshToken());
        return ApiResponse.ok(null, "Logged out");
    }

    @GetMapping("/me")
    public UserInfo me() {
        return users.findById(CurrentUser.id()).map(AuthService::info)
                .orElseThrow(() -> new ResourceNotFoundException("User", CurrentUser.id()));
    }
}
