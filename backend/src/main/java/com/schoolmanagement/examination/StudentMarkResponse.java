package com.schoolmanagement.examination;

import java.math.BigDecimal;

public record StudentMarkResponse(Long id, Long examId, String examName, String subjectName, Integer maxMarks,
                                  Integer passMarks, BigDecimal marksObtained, String grade, String remarks, String status) {}
