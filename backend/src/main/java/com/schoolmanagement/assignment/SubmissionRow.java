package com.schoolmanagement.assignment;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record SubmissionRow(Long studentId, String name, Integer rollNumber, Long submissionId, String status,
                            LocalDateTime submittedAt, BigDecimal marks, String feedback, String remarks, String attachmentUrl) {}
