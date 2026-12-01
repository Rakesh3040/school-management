package com.schoolmanagement.teacherattendance;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public final class TeacherAttendanceDtos {
    private TeacherAttendanceDtos() {}

    public record LocationRequest(
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
            @NotNull @DecimalMin("0.0") @DecimalMax("10000.0") BigDecimal accuracyMeters) {}

    public record AdminPunchRequest(
            @NotNull Long teacherId,
            @NotNull PunchType punchType,
            @NotNull LocalDate attendanceDate,
            @NotNull LocalTime punchTime,
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
            @NotNull @DecimalMin("0.0") @DecimalMax("10000.0") BigDecimal accuracyMeters,
            @NotBlank @Size(max = 500) String reason) {}

    public record CorrectionRequest(
            @NotNull LocalDate attendanceDate,
            @NotNull CorrectionType requestType,
            LocalTime requestedInTime,
            LocalTime requestedOutTime,
            @NotBlank @Size(max = 500) String reason) {}

    public record CorrectionDecision(
            @NotNull CorrectionStatus status,
            @Size(max = 500) String reviewNote) {}

    public record AttendanceRecord(
            Long id, Long teacherId, String employeeCode, String teacherName,
            LocalDate attendanceDate, LocalDateTime inAt, LocalDateTime outAt,
            TeacherAttendanceStatus status,
            BigDecimal inLatitude, BigDecimal inLongitude, BigDecimal inAccuracyMeters,
            BigDecimal outLatitude, BigDecimal outLongitude, BigDecimal outAccuracyMeters,
            boolean inOverridden, boolean outOverridden, Long inOverrideBy, Long outOverrideBy,
            String inOverrideReason, String outOverrideReason, long workedMinutes) {}

    public record CorrectionRecord(
            Long id, String requestNumber, Long teacherId, String employeeCode, String teacherName,
            LocalDate attendanceDate, CorrectionType requestType,
            LocalTime requestedInTime, LocalTime requestedOutTime, String reason, String attachmentUrl,
            CorrectionStatus status, Long reviewedBy, LocalDateTime reviewedAt, String reviewNote) {}

    public record AttendanceSettings(
            String schoolName, BigDecimal campusLatitude, BigDecimal campusLongitude,
            Integer geofenceRadiusMeters, LocalTime shiftStart, LocalTime shiftEnd,
            int shiftGraceMinutes, String timezoneId, LocalDate today, String googleMapsApiKey) {}

    public record AttendanceSummary(long present, long late, long absent, long missingOut,
                                    long pendingCorrections) {}

    public record MonthlySummary(int year, int month, long present, long late, long absent,
                                 long missingOut, long totalWorkedMinutes) {}
}
