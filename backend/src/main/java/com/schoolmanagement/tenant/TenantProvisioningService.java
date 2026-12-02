package com.schoolmanagement.tenant;

import com.schoolmanagement.config.AppProperties;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.flywaydb.core.Flyway;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class TenantProvisioningService {
    private final JdbcTemplate masterJdbc;
    private final AppProperties properties;
    private final PasswordEncoder passwordEncoder;
    private final TenantResolver resolver;
    private final TenantDataSourceManager dataSources;

    public TenantProvisioningService(Map<String, JdbcTemplate> jdbcTemplates,
                                     AppProperties properties,
                                     PasswordEncoder passwordEncoder,
                                     TenantResolver resolver,
                                     TenantDataSourceManager dataSources) {
        this.masterJdbc = jdbcTemplates.get("masterJdbcTemplate");
        this.properties = properties;
        this.passwordEncoder = passwordEncoder;
        this.resolver = resolver;
        this.dataSources = dataSources;
    }

    @Transactional
    public void ensureMasterSchema() {
        masterJdbc.execute("""
            create table if not exists tenants (
              id bigint auto_increment primary key,
              domain_name varchar(255) not null unique,
              organization_name varchar(255) not null,
              database_name varchar(64) not null unique,
              logo_url varchar(1024),
              active boolean not null default true,
              created_at datetime not null,
              updated_at datetime not null
            )
            """);
    }

    public TenantInfo create(TenantDtos.CreateTenantRequest request) {
        ensureMasterSchema();
        String domain = TenantResolver.normalize(request.domainName());
        String database = validateDatabaseName(request.databaseName());

        masterJdbc.update("""
            insert into tenants
              (domain_name, organization_name, database_name, logo_url, active, created_at, updated_at)
            values (?, ?, ?, ?, true, now(), now())
            """,
            domain, request.organizationName(), database, request.logoUrl());

        createAndMigrateDatabase(database);
        createDefaultAdmin(database, request);

        resolver.invalidate(domain);
        return resolver.resolve(domain);
    }

    private void createAndMigrateDatabase(String database) {
        String safeTemplate = validateDatabaseName(properties.tenant().templateDatabase());
        masterJdbc.execute("create database if not exists `" + database + "` character set utf8mb4 collate utf8mb4_unicode_ci");

        List<String> tables = masterJdbc.queryForList(
                "select table_name from information_schema.tables where table_schema = ? and table_type = 'BASE TABLE'",
                String.class,
                safeTemplate);
        for (String table : tables) {
            if ("flyway_schema_history".equalsIgnoreCase(table)) continue;
            masterJdbc.execute("create table if not exists `" + database + "`.`" + table
                    + "` like `" + safeTemplate + "`.`" + table + "`");
        }

        HikariConfig config = new HikariConfig();
        AppProperties.Tenant tenantProps = properties.tenant();
        config.setJdbcUrl("jdbc:mysql://" + tenantProps.dbHost() + ":" + tenantProps.dbPort()
                + "/" + database + "?" + tenantProps.urlParameters());
        config.setUsername(tenantProps.dbUsername());
        config.setPassword(tenantProps.dbPassword());
        config.setPoolName("provision-" + database);
        HikariDataSource dataSource = new HikariDataSource(config);
        try {
            Flyway.configure()
                    .dataSource(dataSource)
                    .locations("classpath:db/migration/tenant")
                    .baselineOnMigrate(true)
                    .baselineVersion("0")
                    .load()
                    .migrate();
        } finally {
            dataSource.close();
        }
    }

    private void createDefaultAdmin(String database, TenantDtos.CreateTenantRequest request) {
        AppProperties.Tenant tenantProps = properties.tenant();
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl("jdbc:mysql://" + tenantProps.dbHost() + ":" + tenantProps.dbPort()
                + "/" + database + "?" + tenantProps.urlParameters());
        config.setUsername(tenantProps.dbUsername());
        config.setPassword(tenantProps.dbPassword());
        HikariDataSource dataSource = new HikariDataSource(config);
        try {
            JdbcTemplate tenantJdbc = new JdbcTemplate(dataSource);
            tenantJdbc.update(
                    "insert into schools (code, name, address, shift_grace_minutes, timezone_id, created_at, updated_at) values (?, ?, '', 10, 'Asia/Kolkata', now(), now())",
                    "TENANT", request.organizationName());
            Long sid = tenantJdbc.queryForObject("select id from schools where code = 'TENANT'", Long.class);
            tenantJdbc.update("""
                insert into users
                  (school_id, username, password_hash, full_name, role, status, failed_attempts, created_at, updated_at)
                values (?, ?, ?, ?, 'ADMIN', 'ACTIVE', 0, now(), now())
                """,
                sid, request.adminUsername().trim().toLowerCase(Locale.ROOT),
                passwordEncoder.encode(request.adminPassword()), request.adminName());
        } finally {
            dataSource.close();
        }
    }

    private String validateDatabaseName(String databaseName) {
        String database = databaseName == null ? "" : databaseName.trim().toLowerCase(Locale.ROOT);
        if (!database.matches("^[a-z][a-z0-9_]{2,63}$")) {
            throw new IllegalArgumentException("Invalid tenant database name");
        }
        return database;
    }
}
