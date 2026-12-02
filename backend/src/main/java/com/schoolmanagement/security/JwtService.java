package com.schoolmanagement.security;

import com.schoolmanagement.config.AppProperties;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.User;
import com.schoolmanagement.tenant.TenantContext;
import com.schoolmanagement.tenant.TenantInfo;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey key;
    private final long accessSeconds;

    public JwtService(AppProperties props) {
        this.key = Keys.hmacShaKeyFor(props.jwt().secret().getBytes(StandardCharsets.UTF_8));
        this.accessSeconds = props.jwt().accessTokenMinutes() * 60L;
    }

    public long accessTokenSeconds() {
        return accessSeconds;
    }

    public String createAccessToken(User u) {
        Instant now = Instant.now();
        TenantInfo tenant = TenantContext.get();
        var builder = Jwts.builder()
                .subject(String.valueOf(u.getId()))
                .claim("tenant", tenant == null ? null : tenant.domainName())
                .claim("schoolId", u.getSchoolId())
                .claim("username", u.getUsername())
                .claim("name", u.getFullName())
                .claim("role", u.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(accessSeconds)));
        if (u.getProfileId() != null) {
            builder.claim("profileId", u.getProfileId());
        }
        return builder.signWith(key).compact();
    }

    /** Throws JwtException when the token is invalid or expired. */
    public AuthUser parse(String token) {
        Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        Number profile = c.get("profileId", Number.class);
        return new AuthUser(Long.valueOf(c.getSubject()), c.get("schoolId", Number.class).longValue(),
                c.get("username", String.class), c.get("name", String.class),
                Role.valueOf(c.get("role", String.class)), profile == null ? null : profile.longValue(),
                c.get("tenant", String.class));
    }
}
