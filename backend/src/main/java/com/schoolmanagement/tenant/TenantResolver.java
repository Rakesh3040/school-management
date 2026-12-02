package com.schoolmanagement.tenant;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class TenantResolver {
    private final JdbcTemplate masterJdbc;
    private final Map<String, TenantInfo> cache = new ConcurrentHashMap<>();

    public TenantResolver(Map<String, JdbcTemplate> jdbcTemplates) {
        this.masterJdbc = jdbcTemplates.get("masterJdbcTemplate");
    }

    public TenantInfo resolve(String domainName) {
        if (domainName == null || domainName.isBlank()) {
            throw TenantException.missing();
        }
        String domain = normalize(domainName);
        TenantInfo cached = cache.get(domain);
        if (cached != null) return cached;

        try {
            TenantInfo tenant = masterJdbc.queryForObject("""
                select id, domain_name, organization_name, database_name, logo_url, active
                from tenants where domain_name = ? 
                """,
                (rs, rowNum) -> new TenantInfo(
                        rs.getLong("id"),
                        rs.getString("domain_name"),
                        rs.getString("organization_name"),
                        rs.getString("database_name"),
                        rs.getString("logo_url"),
                        rs.getBoolean("active")),
                domain);
            if (!tenant.active()) throw TenantException.inactive(domain);
            cache.put(domain, tenant);
            return tenant;
        } catch (TenantException ex) {
            throw ex;
        } catch (org.springframework.dao.EmptyResultDataAccessException ex) {
            throw TenantException.invalid(domain);
        }
    }

    public void invalidate(String domainName) {
        if (domainName != null) cache.remove(normalize(domainName));
    }

    public static String normalize(String domainName) {
        String domain = domainName.trim().toLowerCase(Locale.ROOT);
        if (domain.startsWith("www.")) domain = domain.substring(4);
        return domain;
    }
}
