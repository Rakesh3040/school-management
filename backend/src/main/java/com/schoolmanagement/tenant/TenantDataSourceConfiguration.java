package com.schoolmanagement.tenant;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;

@Configuration
public class TenantDataSourceConfiguration {

    @Bean(name = "masterDataSource")
    public DataSource masterDataSource(DataSourceProperties properties) {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(properties.getUrl());
        config.setUsername(properties.getUsername());
        config.setPassword(properties.getPassword());
        config.setPoolName("school-master");
        config.setMaximumPoolSize(10);
        config.setMinimumIdle(2);
        config.setConnectionTimeout(20000);
        return new HikariDataSource(config);
    }

    @Bean(name = "masterJdbcTemplate")
    public JdbcTemplate masterJdbcTemplate(javax.sql.DataSource masterDataSource) {
        return new JdbcTemplate(masterDataSource);
    }

    @Bean
    @Primary
    public DataSource dataSource(DataSource masterDataSource, TenantDataSourceManager tenantDataSources) {
        return new RoutingTenantDataSource(masterDataSource, tenantDataSources);
    }
}
