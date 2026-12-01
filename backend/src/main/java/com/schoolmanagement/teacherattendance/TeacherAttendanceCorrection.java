package com.schoolmanagement.teacherattendance;

import com.schoolmanagement.common.entity.TenantEntity;
import com.schoolmanagement.teacher.Teacher;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "teacher_attendance_corrections",
        indexes = {
                @Index(name = "idx_teacher_attendance_correction_queue", columnList = "school_id,status,created_at"),
                @Index(name = "idx_teacher_attendance_correction_teacher", columnList = "school_id,teacher_id,attendance_date")
        })
@Getter
@Setter
public class TeacherAttendanceCorrection extends TenantEntity {
    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", insertable = false, updatable = false)
    private Teacher teacher;

    @Column(name = "request_number", nullable = false, length = 48)
    private String requestNumber;

    @Column(name = "pending_key", length = 100)
    private String pendingKey;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "request_type", nullable = false, length = 24)
    private CorrectionType requestType;

    @Column(name = "requested_in_time")
    private LocalTime requestedInTime;

    @Column(name = "requested_out_time")
    private LocalTime requestedOutTime;

    @Column(nullable = false, length = 500)
    private String reason;

    @Column(name = "attachment_key", length = 100)
    private String attachmentKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private CorrectionStatus status = CorrectionStatus.PENDING;

    @Column(name = "reviewed_by")
    private Long reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "review_note", length = 500)
    private String reviewNote;
}
