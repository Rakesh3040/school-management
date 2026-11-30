package com.schoolmanagement.assignment;

import java.math.BigDecimal;
import java.time.LocalDate;

public record AssignmentListResponse(Long id, String title, String subjectName, String className, String sectionName,
                                     Long classId, Long sectionId, LocalDate dueDate, Integer maxMarks, String status,
                                     String submissionStatus, BigDecimal marks, String description, String attachmentUrl) {}
