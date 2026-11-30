package com.schoolmanagement.attendance;

/** One roster line: a student and their status for the chosen date (null status = not marked yet). */
public record AttendanceRow(Long studentId, String name, Integer rollNumber, String status, String remarks, boolean hasPhoto) {}
