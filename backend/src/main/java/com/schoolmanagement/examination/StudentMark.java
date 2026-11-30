package com.schoolmanagement.examination;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "student_marks")
@Getter
@Setter
public class StudentMark extends TenantEntity {
    @Column(name = "exam_schedule_id", nullable = false)
    private Long examScheduleId;
    @Column(name = "student_id", nullable = false)
    private Long studentId;
    @Column(name = "marks_obtained", precision = 6, scale = 2)
    private BigDecimal marksObtained;
    @Column(length = 5)
    private String grade;
    private String remarks;
    @Column(nullable = false, length = 12)
    private String status = "DRAFT";
    @Column(name = "entered_by")
    private Long enteredBy;
}
