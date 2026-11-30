package com.schoolmanagement.timetable;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalTime;

@Entity
@Table(name = "timetables")
@Getter
@Setter
public class Timetable extends TenantEntity {
    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;
    @Column(name = "class_id", nullable = false)
    private Long classId;
    @Column(name = "section_id", nullable = false)
    private Long sectionId;
    @Column(name = "subject_id", nullable = false)
    private Long subjectId;
    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;
    @Column(name = "day_of_week", nullable = false, length = 12)
    private String dayOfWeek;
    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;
    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;
    @Column(name = "room_number", length = 20)
    private String roomNumber;
}
