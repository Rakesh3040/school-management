package com.schoolmanagement.tenant;

public record TenantInfo(
        Long id,
        String domainName,
        String organizationName,
        String databaseName,
        String logoUrl,
        boolean active) {
}
