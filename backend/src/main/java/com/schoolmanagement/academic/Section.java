package com.schoolmanagement.academic;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "sections")
@Getter
@Setter
public class Section extends TenantEntity {
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(nullable = false, length = 30)
    private String name;
    @Column(name = "class_teacher_id")
    private Long classTeacherId;
}
