package com.schoolmanagement.timetable;

import java.time.LocalTime;

public record TimetableEntry(Long id, Long classId, String className, Long sectionId, String sectionName,
                             Long subjectId, String subjectName, Long teacherId, String teacherName,
                             String dayOfWeek, LocalTime startTime, LocalTime endTime, String roomNumber) {}
