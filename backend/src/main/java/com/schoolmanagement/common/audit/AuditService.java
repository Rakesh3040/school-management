package com.schoolmanagement.common.audit;

import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes audit rows in their own transaction so a failed business transaction still leaves a trail
 * (e.g. failed logins). Never pass passwords, tokens or secrets as old/new values.
 */
@Service
public class AuditService {

    private final AuditLogRepository repo;

    public AuditService(AuditLogRepository repo) {
        this.repo = repo;
    }

    public void log(String action, String entityType, Object entityId, String oldValue, String newValue) {
        AuthUser u = CurrentUser.getOrNull();
        if (u == null) {
            return;
        }
        logAs(u.schoolId(), u.id(), action, entityType, entityId, oldValue, newValue);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logAs(Long schoolId, Long userId, String action, String entityType, Object entityId,
                      String oldValue, String newValue) {
        AuditLog a = new AuditLog();
        a.setSchoolId(schoolId);
        a.setUserId(userId);
        a.setAction(action);
        a.setEntityType(entityType);
        a.setEntityId(entityId == null ? null : String.valueOf(entityId));
        a.setOldValue(oldValue);
        a.setNewValue(newValue);
        a.setIpAddress(clientIp());
        repo.save(a);
    }

    private String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest r = attrs.getRequest();
            String xff = r.getHeader("X-Forwarded-For");
            return xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : r.getRemoteAddr();
        }
        return null;
    }
}
