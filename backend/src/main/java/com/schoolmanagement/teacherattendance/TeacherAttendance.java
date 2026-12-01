package com.schoolmanagement.teacherattendance;

import com.schoolmanagement.common.entity.TenantEntity;
import com.schoolmanagement.teacher.Teacher;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "teacher_attendance",
        uniqueConstraints = @UniqueConstraint(name = "uq_teacher_attendance_day",
                columnNames = {"school_id", "teacher_id", "attendance_date"}),
        indexes = {
                @Index(name = "idx_teacher_attendance_date", columnList = "school_id,attendance_date,status"),
                @Index(name = "idx_teacher_attendance_teacher_date", columnList = "school_id,teacher_id,attendance_date")
        })
@Getter
@Setter
public class TeacherAttendance extends TenantEntity {
    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", insertable = false, updatable = false)
    private Teacher teacher;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;

    @Column(name = "in_at")
    private LocalDateTime inAt;

    @Column(name = "out_at")
    private LocalDateTime outAt;

    @Column(name = "in_latitude", precision = 10, scale = 7)
    private BigDecimal inLatitude;

    @Column(name = "in_longitude", precision = 10, scale = 7)
    private BigDecimal inLongitude;

    @Column(name = "in_accuracy_m", precision = 8, scale = 2)
    private BigDecimal inAccuracyM;

    @Column(name = "out_latitude", precision = 10, scale = 7)
    private BigDecimal outLatitude;

    @Column(name = "out_longitude", precision = 10, scale = 7)
    private BigDecimal outLongitude;

    @Column(name = "out_accuracy_m", precision = 8, scale = 2)
    private BigDecimal outAccuracyM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TeacherAttendanceStatus status;

    @Column(name = "marked_by")
    private Long markedBy;

    @Column(name = "in_override_by")
    private Long inOverrideBy;

    @Column(name = "in_override_reason", length = 500)
    private String inOverrideReason;

    @Column(name = "out_override_by")
    private Long outOverrideBy;

    @Column(name = "out_override_reason", length = 500)
    private String outOverrideReason;

    @Column(name = "in_reminder_sent_at")
    private LocalDateTime inReminderSentAt;

    @Column(name = "out_reminder_sent_at")
    private LocalDateTime outReminderSentAt;
}
