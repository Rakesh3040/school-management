package com.schoolmanagement.attendance;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "attendance")
@Getter
@Setter
public class Attendance extends TenantEntity {
    @Column(name = "student_id", nullable = false)
    private Long studentId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "section_id", nullable = false)
    private Long sectionId;
    @Column(name = "attendance_date", nullable = false)
    private LocalDate attendanceDate;
    @Column(nullable = false, length = 12)
    private String status;
    @Column(name = "marked_by", nullable = false)
    private Long markedBy;
    private String remarks;
}
