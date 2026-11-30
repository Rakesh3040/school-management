package com.schoolmanagement.examination;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "grades")
@Getter
@Setter
public class Grade extends TenantEntity {
    @Column(name = "grade_name", nullable = false, length = 5)
    private String gradeName;
    @Column(name = "min_percent", nullable = false)
    private BigDecimal minPercent;
    @Column(name = "max_percent", nullable = false)
    private BigDecimal maxPercent;
}
