package com.schoolmanagement.examination;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "exams")
@Getter
@Setter
public class Exam extends TenantEntity {
    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;
    @Column(nullable = false)
    private String name;
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;
    @Column(nullable = false, length = 12)
    private String status = "DRAFT";
}
