package com.schoolmanagement.common.audit;

import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.security.CurrentUser;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditController {

    public record AuditLogResponse(Long id, Long userId, String username, String action, String entityType, String entityId,
                                   String oldValue, String newValue, String ipAddress, LocalDateTime createdAt) {}

    private static final Map<String, String> SORTS = Map.of("createdAt", "createdAt", "action", "action",
            "entityType", "entityType");

    private final AuditLogRepository repo;
    private final PageHelper pages;

    public AuditController(AuditLogRepository repo, PageHelper pages) {
        this.repo = repo;
        this.pages = pages;
    }

    @GetMapping
    public PageResponse<AuditLogResponse> list(@RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "10") int size,
                                               @RequestParam(required = false) String sort,
                                               @RequestParam(defaultValue = "") String action,
                                               @RequestParam(defaultValue = "") String entityType,
                                               @RequestParam(defaultValue = "") String entityId) {
        var pageable = pages.of(page, size, sort == null ? "createdAt,desc" : sort, SORTS, "createdAt");
        return PageResponse.from(repo.search(CurrentUser.schoolId(), action, entityType, entityId, pageable)
                .map(a -> new AuditLogResponse(a.getId(), a.getUserId(), a.getUsername(), a.getAction(), a.getEntityType(),
                        a.getEntityId(), a.getOldValue(), a.getNewValue(), a.getIpAddress(), a.getCreatedAt())));
    }
}
