package com.schoolmanagement.examination;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ResultRow(Long examId, String examName, Long scheduleId, String subjectName, LocalDate examDate,
                        Integer maxMarks, Integer passMarks, BigDecimal marksObtained, String grade, String remarks) {}
