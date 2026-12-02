package com.schoolmanagement.tenant;

import org.springframework.jdbc.datasource.lookup.AbstractRoutingDataSource;

import javax.sql.DataSource;

public class RoutingTenantDataSource extends AbstractRoutingDataSource {
    private final DataSource defaultDataSource;
    private final TenantDataSourceManager dataSources;

    public RoutingTenantDataSource(DataSource defaultDataSource, TenantDataSourceManager dataSources) {
        this.defaultDataSource = defaultDataSource;
        this.dataSources = dataSources;
        setDefaultTargetDataSource(defaultDataSource);
        setTargetDataSources(java.util.Collections.emptyMap());
    }

    @Override
    protected Object determineCurrentLookupKey() {
        TenantInfo tenant = TenantContext.get();
        if (tenant == null) return null;
        return tenant.databaseName();
    }

    @Override
    protected DataSource determineTargetDataSource() {
        TenantInfo tenant = TenantContext.get();
        if (tenant == null) return defaultDataSource;
        return dataSources.getDataSource(tenant);
    }
}
