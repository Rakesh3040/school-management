package com.schoolmanagement.academic;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "classes")
@Getter
@Setter
public class SchoolClass extends TenantEntity {
    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;
    @Column(nullable = false, length = 50)
    private String name;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
}
