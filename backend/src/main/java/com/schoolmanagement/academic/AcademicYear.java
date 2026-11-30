package com.schoolmanagement.academic;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "academic_years")
@Getter
@Setter
public class AcademicYear extends TenantEntity {
    @Column(nullable = false, length = 30)
    private String name;
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;
    @Column(name = "current_year", nullable = false)
    private boolean currentYear;
}
