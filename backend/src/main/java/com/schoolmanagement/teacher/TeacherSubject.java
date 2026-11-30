package com.schoolmanagement.teacher;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** Teacher -> subject -> class/section assignment. Drives every teacher authorization check. */
@Entity
@Table(name = "teacher_subjects")
@Getter
@Setter
public class TeacherSubject extends TenantEntity {
    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;
    @Column(name = "subject_id", nullable = false)
    private Long subjectId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "section_id", nullable = false)
    private Long sectionId;
    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;
}
