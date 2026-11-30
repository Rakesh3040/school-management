package com.schoolmanagement.assignment;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "assignment_submissions")
@Getter
@Setter
public class AssignmentSubmission extends TenantEntity {
    @Column(name = "assignment_id", nullable = false)
    private Long assignmentId;
    @Column(name = "student_id", nullable = false)
    private Long studentId;
    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;
    @Column(name = "attachment_url")
    private String attachmentUrl;
    private String remarks;
    @Column(precision = 6, scale = 2)
    private BigDecimal marks;
    private String feedback;
    /** SUBMITTED | LATE | GRADED | RETURNED (ASSIGNED is implied by the absence of a row). */
    @Column(nullable = false, length = 12)
    private String status = "SUBMITTED";
}
