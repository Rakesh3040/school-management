package com.schoolmanagement.common.audit;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "audit_logs")
@Getter
@Setter
public class AuditLog extends TenantEntity {
    @Column(name = "user_id")
    private Long userId;
    @Column(length = 80)
    private String username;
    @Column(nullable = false, length = 30)
    private String action;
    @Column(name = "entity_type", length = 50)
    private String entityType;
    @Column(name = "entity_id", length = 50)
    private String entityId;
    @Column(name = "old_value", columnDefinition = "TEXT")
    private String oldValue;
    @Column(name = "new_value", columnDefinition = "TEXT")
    private String newValue;
    @Column(name = "ip_address", length = 45)
    private String ipAddress;
}
