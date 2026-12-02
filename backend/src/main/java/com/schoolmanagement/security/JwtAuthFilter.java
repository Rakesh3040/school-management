package com.schoolmanagement.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import com.schoolmanagement.tenant.TenantContext;
import com.schoolmanagement.tenant.TenantException;
import com.schoolmanagement.tenant.TenantResolver;
import java.util.Map;
import org.slf4j.MDC;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwt;
    private final ObjectMapper mapper;

    public JwtAuthFilter(JwtService jwt, ObjectMapper mapper) {
        this.jwt = jwt;
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                AuthUser user = jwt.parse(header.substring(7));
                String requestTenant = TenantContext.domainName();
                if (requestTenant == null || user.tenant() == null
                        || !TenantResolver.normalize(requestTenant).equals(TenantResolver.normalize(user.tenant()))) {
                    TenantException ex = TenantException.mismatch();
                    res.setStatus(ex.status());
                    res.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    res.setHeader("X-Tenant-Error", ex.code());
                    mapper.writeValue(res.getOutputStream(), Map.of(
                            "status", ex.status(),
                            "error", ex.code(),
                            "message", ex.getMessage()));
                    return;
                }
                var auth = new UsernamePasswordAuthenticationToken(user, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name())));
                SecurityContextHolder.getContext().setAuthentication(auth);
                MDC.put("user", user.username());
            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();   // falls through to the 401 entry point
            }
        }
        try {
            chain.doFilter(req, res);
        } finally {
            MDC.remove("user");
        }
    }
}
