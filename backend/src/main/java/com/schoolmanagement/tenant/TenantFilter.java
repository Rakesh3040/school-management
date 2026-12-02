package com.schoolmanagement.tenant;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class TenantFilter extends OncePerRequestFilter {
    public static final String HEADER = "X-Tenant-Domain";
    private final TenantResolver resolver;
    private final ObjectMapper mapper;

    public TenantFilter(TenantResolver resolver, ObjectMapper mapper) {
        this.resolver = resolver;
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        try {
            String domain = request.getHeader(HEADER);
            TenantInfo tenant = resolver.resolve(domain);
            TenantContext.set(tenant);
            chain.doFilter(request, response);
        } catch (TenantException ex) {
            response.setStatus(ex.status());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setHeader("X-Tenant-Error", ex.code());
            mapper.writeValue(response.getOutputStream(), Map.of(
                    "status", ex.status(),
                    "error", ex.code(),
                    "message", ex.getMessage()));
        } finally {
            TenantContext.clear();
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
                || path.startsWith("/actuator/")
                || path.startsWith("/api-docs")
                || path.startsWith("/swagger-ui");
    }
}
