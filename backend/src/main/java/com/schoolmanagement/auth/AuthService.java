package com.schoolmanagement.auth;

import com.schoolmanagement.auth.AuthDtos.LoginResponse;
import com.schoolmanagement.auth.AuthDtos.UserInfo;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.config.AppProperties;
import com.schoolmanagement.security.JwtService;
import com.schoolmanagement.user.User;
import com.schoolmanagement.user.UserRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AppProperties props;
    private final AuditService audit;

    public AuthService(UserRepository users, RefreshTokenRepository refreshTokens, PasswordEncoder encoder,
                       JwtService jwt, AppProperties props, AuditService audit) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.props = props;
        this.audit = audit;
    }

    // noRollbackFor: the failed-attempt counter must be persisted even though we throw
    @Transactional(noRollbackFor = {BadCredentialsException.class, LockedException.class})
    public LoginResponse login(String username, String password) {
        User u = users.findByUsername(username).orElseThrow(() -> new BadCredentialsException("Invalid username or password"));

        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(LocalDateTime.now())) {
            throw new LockedException("Account temporarily locked. Try again later.");
        }
        if (!"ACTIVE".equals(u.getStatus())) {
            throw new BadCredentialsException("Account is disabled");
        }
        if (!encoder.matches(password, u.getPasswordHash())) {
            int attempts = u.getFailedAttempts() + 1;
            u.setFailedAttempts(attempts);
            if (attempts >= props.security().maxFailedLogins()) {
                u.setLockedUntil(LocalDateTime.now().plusMinutes(props.security().lockoutMinutes()));
                u.setFailedAttempts(0);
            }
            audit.logAs(u.getSchoolId(), u.getId(), u.getUsername(), "LOGIN_FAILED", "User", u.getId(), null, null);
            throw new BadCredentialsException("Invalid username or password");
        }

        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        u.setLastLoginAt(LocalDateTime.now());
        audit.logAs(u.getSchoolId(), u.getId(), u.getUsername(), "LOGIN", "User", u.getId(), null, null);
        return issue(u);
    }

    /** Refresh-token rotation: every refresh revokes the presented token and issues a new pair. */
    @Transactional
    public LoginResponse refresh(String rawToken) {
        RefreshToken t = refreshTokens.findByTokenHash(hash(rawToken))
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));
        if (t.isRevoked()) {
            // Reuse of a rotated token: assume theft and kill every session of this user.
            refreshTokens.revokeAllForUser(t.getUserId());
            throw new BadCredentialsException("Refresh token reuse detected");
        }
        if (t.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadCredentialsException("Refresh token expired");
        }
        t.setRevoked(true);
        User u = users.findById(t.getUserId()).orElseThrow(() -> new BadCredentialsException("Unknown user"));
        if (!"ACTIVE".equals(u.getStatus())) {
            throw new BadCredentialsException("Account is disabled");
        }
        return issue(u);
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokens.findByTokenHash(hash(rawToken)).ifPresent(t -> t.setRevoked(true));
    }

    private LoginResponse issue(User u) {
        byte[] bytes = new byte[48];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        RefreshToken t = new RefreshToken();
        t.setUserId(u.getId());
        t.setTokenHash(hash(raw));
        t.setExpiresAt(LocalDateTime.now().plusDays(props.jwt().refreshTokenDays()));
        refreshTokens.save(t);

        return new LoginResponse(jwt.createAccessToken(u), raw, jwt.accessTokenSeconds(), info(u));
    }

    public static UserInfo info(User u) {
        return new UserInfo(u.getId(), u.getFullName(), u.getUsername(), u.getRole(), u.getProfileId());
    }

    private static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
