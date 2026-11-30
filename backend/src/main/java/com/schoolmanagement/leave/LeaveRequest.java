package com.schoolmanagement.leave;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "leave_requests")
@Getter
@Setter
public class LeaveRequest extends TenantEntity {
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "leave_type", nullable = false, length = 30)
    private String leaveType;
    @Column(name = "from_date", nullable = false)
    private LocalDate fromDate;
    @Column(name = "to_date", nullable = false)
    private LocalDate toDate;
    @Column(nullable = false, length = 500)
    private String reason;
    @Column(name = "attachment_url")
    private String attachmentUrl;
    @Column(nullable = false, length = 12)
    private String status = "PENDING";
    @Column(name = "approved_by")
    private Long approvedBy;
    @Column(name = "approved_at")
    private LocalDateTime approvedAt;
    private String remarks;
}
