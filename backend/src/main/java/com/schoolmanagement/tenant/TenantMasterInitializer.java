package com.schoolmanagement.tenant;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TenantMasterInitializer implements CommandLineRunner {
    private final TenantProvisioningService provisioning;

    public TenantMasterInitializer(TenantProvisioningService provisioning) {
        this.provisioning = provisioning;
    }

    @Override
    public void run(String... args) {
        provisioning.ensureMasterSchema();
    }
}
