package com.schoolmanagement.leave;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record LeaveResponse(Long id, Long userId, String applicantName, String role, String leaveType, LocalDate fromDate,
                            LocalDate toDate, String reason, String attachmentUrl, String status, String remarks,
                            LocalDateTime approvedAt, LocalDateTime createdAt) {}
