package com.schoolmanagement.assignment;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "assignments")
@Getter
@Setter
public class Assignment extends TenantEntity {
    @Column(nullable = false)
    private String title;
    @Column(columnDefinition = "TEXT")
    private String description;
    @Column(name = "subject_id", nullable = false)
    private Long subjectId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "section_id", nullable = false)
    private Long sectionId;
    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;
    @Column(name = "assigned_date", nullable = false)
    private LocalDate assignedDate;
    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;
    @Column(name = "max_marks", nullable = false)
    private int maxMarks = 100;
    @Column(name = "attachment_url")
    private String attachmentUrl;
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";
}
