package com.schoolmanagement.fees;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "fee_structures")
@Getter
@Setter
public class FeeStructure extends TenantEntity {
    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;
    @Column(name = "due_date")
    private LocalDate dueDate;
}
