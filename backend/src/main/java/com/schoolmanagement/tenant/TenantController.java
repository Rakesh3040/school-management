package com.schoolmanagement.tenant;

import com.schoolmanagement.config.AppProperties;
import com.schoolmanagement.common.response.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class TenantController {
    private final TenantResolver resolver;
    private final AppProperties properties;
    private final TenantProvisioningService provisioning;

    public TenantController(TenantResolver resolver, AppProperties properties, TenantProvisioningService provisioning) {
        this.resolver = resolver;
        this.properties = properties;
        this.provisioning = provisioning;
    }

    @GetMapping("/public/tenant-config")
    public TenantDtos.TenantConfig tenantConfig() {
        TenantInfo tenant = TenantContext.get();
        return new TenantDtos.TenantConfig(
                tenant.domainName(),
                tenant.organizationName(),
                tenant.logoUrl(),
                properties.tenant().applicationLogoUrl());
    }

    @PostMapping("/v1/tenants")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TenantInfo> createTenant(@Valid @RequestBody TenantDtos.CreateTenantRequest request) {
        TenantInfo tenant = provisioning.create(request);
        return ApiResponse.ok(tenant, "Tenant created");
    }
}
