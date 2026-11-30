package com.schoolmanagement.academic;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "subjects")
@Getter
@Setter
public class Subject extends TenantEntity {
    @Column(name = "subject_code", nullable = false, length = 30)
    private String subjectCode;
    @Column(name = "subject_name", nullable = false)
    private String subjectName;
    private String description;
    @Column(name = "class_id")
    private Long classId;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
}
