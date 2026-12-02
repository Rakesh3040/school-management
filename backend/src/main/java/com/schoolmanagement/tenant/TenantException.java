package com.schoolmanagement.tenant;

public class TenantException extends RuntimeException {
    private final String code;
    private final int status;

    public TenantException(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public String code() {
        return code;
    }

    public int status() {
        return status;
    }

    public static TenantException missing() {
        return new TenantException(400, "TENANT_REQUIRED", "X-Tenant-Domain header is required");
    }

    public static TenantException invalid(String domain) {
        return new TenantException(404, "INVALID_TENANT", "Tenant not found: " + domain);
    }

    public static TenantException inactive(String domain) {
        return new TenantException(403, "INACTIVE_TENANT", "Tenant is inactive: " + domain);
    }

    public static TenantException mismatch() {
        return new TenantException(403, "TENANT_ACCESS_DENIED", "JWT tenant does not match X-Tenant-Domain");
    }
}
