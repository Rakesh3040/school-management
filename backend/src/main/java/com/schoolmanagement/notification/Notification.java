package com.schoolmanagement.notification;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "notifications")
@Getter
@Setter
public class Notification extends TenantEntity {
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(nullable = false)
    private String title;
    @Column(nullable = false, length = 500)
    private String message;
    @Column(nullable = false, length = 20)
    private String type;
    @Column(nullable = false, length = 10)
    private String channel = "IN_APP";
    @Column(nullable = false, length = 20)
    private String status = "SENT";
    @Column(name = "read_status", nullable = false)
    private boolean readStatus;
}
