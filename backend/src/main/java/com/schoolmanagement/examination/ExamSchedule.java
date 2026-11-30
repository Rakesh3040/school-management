package com.schoolmanagement.examination;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "exam_schedules")
@Getter
@Setter
public class ExamSchedule extends TenantEntity {
    @Column(name = "exam_id", nullable = false)
    private Long examId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "subject_id", nullable = false)
    private Long subjectId;
    @Column(name = "exam_date", nullable = false)
    private LocalDate examDate;
    @Column(name = "start_time")
    private LocalTime startTime;
    @Column(name = "end_time")
    private LocalTime endTime;
    @Column(name = "max_marks", nullable = false)
    private int maxMarks = 100;
    @Column(name = "pass_marks", nullable = false)
    private int passMarks = 35;
}
