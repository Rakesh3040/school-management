package com.schoolmanagement.examination;

import java.time.LocalDate;
import java.time.LocalTime;

public record ExamScheduleResponse(Long id, Long examId, String examName, Long classId, String className, Long subjectId,
                                   String subjectName, LocalDate examDate, LocalTime startTime, LocalTime endTime,
                                   Integer maxMarks, Integer passMarks) {}
