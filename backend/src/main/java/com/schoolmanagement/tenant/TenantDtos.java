package com.schoolmanagement.tenant;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public final class TenantDtos {
    private TenantDtos() {}

    public record TenantConfig(
            String domainName,
            String organizationName,
            String logoUrl,
            String applicationLogoUrl) {}

    public record CreateTenantRequest(
            @NotBlank @Pattern(regexp = "^[a-z0-9.-]+$", message = "domainName contains invalid characters")
            String domainName,
            @NotBlank String organizationName,
            @NotBlank String databaseName,
            String logoUrl,
            @NotBlank String adminUsername,
            @NotBlank String adminPassword,
            @NotBlank String adminName) {}
}
