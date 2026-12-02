package com.schoolmanagement.tenant;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import com.schoolmanagement.config.AppProperties;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class TenantDataSourceManager {
    private final AppProperties properties;
    private final Map<String, HikariDataSource> dataSources = new ConcurrentHashMap<>();

    public TenantDataSourceManager(AppProperties properties) {
        this.properties = properties;
    }

    public DataSource getDataSource(TenantInfo tenant) {
        return dataSources.computeIfAbsent(tenant.databaseName(), name -> create(tenant));
    }

    public HikariDataSource create(TenantInfo tenant) {
        TenantDataSourceManager configClass = this;
        AppProperties.Tenant tenantProps = properties.tenant();
        HikariConfig config = new HikariConfig();
        config.setPoolName("tenant-" + tenant.domainName());
        config.setJdbcUrl("jdbc:mysql://" + tenantProps.dbHost() + ":" + tenantProps.dbPort()
                + "/" + tenant.databaseName() + "?" + tenantProps.urlParameters());
        config.setUsername(tenantProps.dbUsername());
        config.setPassword(tenantProps.dbPassword());
        config.setMaximumPoolSize(20);
        config.setMinimumIdle(2);
        config.setConnectionTimeout(20000);
        return new HikariDataSource(config);
    }

    public void evict(String databaseName) {
        HikariDataSource dataSource = dataSources.remove(databaseName);
        if (dataSource != null) dataSource.close();
    }
}
