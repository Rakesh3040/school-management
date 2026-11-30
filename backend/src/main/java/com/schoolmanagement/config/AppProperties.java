package com.schoolmanagement.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Cors cors, Security security, Pagination pagination,
                            Attendance attendance, Seed seed) {
    public record Jwt(String secret, int accessTokenMinutes, int refreshTokenDays) {}
    public record Cors(String allowedOrigins) {}
    public record Security(int maxFailedLogins, int lockoutMinutes) {}
    public record Pagination(int defaultSize, int maxSize) {}
    public record Attendance(int editWindowDays) {}
    public record Seed(boolean enabled, int students) {}
}
