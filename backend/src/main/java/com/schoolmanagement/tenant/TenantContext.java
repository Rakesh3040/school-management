package com.schoolmanagement.tenant;

import org.slf4j.MDC;

public final class TenantContext {
    private static final ThreadLocal<TenantInfo> CURRENT = new ThreadLocal<>();

    private TenantContext() {}

    public static void set(TenantInfo tenant) {
        CURRENT.set(tenant);
        MDC.put("tenant", tenant.domainName());
    }

    public static TenantInfo get() {
        return CURRENT.get();
    }

    public static String domainName() {
        TenantInfo tenant = CURRENT.get();
        return tenant == null ? null : tenant.domainName();
    }

    public static void clear() {
        CURRENT.remove();
        MDC.remove("tenant");
    }
}
