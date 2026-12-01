package com.schoolmanagement.teacherattendance;

import java.time.LocalDate;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.report.TeacherAttendanceReportExporter;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AdminPunchRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceRecord;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceSettings;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceSummary;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionDecision;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionRecord;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.LocationRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.MonthlySummary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api/v1/teacher-attendance")
public class TeacherAttendanceController {
    private static final Map<String, String> ATTENDANCE_SORTS = Map.of(
            "date", "attendanceDate", "status", "status", "id", "id");
    private static final Map<String, String> CORRECTION_SORTS = Map.of("createdAt", "createdAt");

    private final TeacherAttendanceService service;
    private final PageHelper pages;
    private final TeacherAttendanceReportExporter reports;

    public TeacherAttendanceController(TeacherAttendanceService service, PageHelper pages,
                                       TeacherAttendanceReportExporter reports) {
        this.service = service;
        this.pages = pages;
        this.reports = reports;
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public AttendanceSettings settings() {
        return service.settings();
    }

    @GetMapping("/me/today")
    @PreAuthorize("hasRole('TEACHER')")
    public AttendanceRecord today() {
        return service.todayForCurrentTeacher();
    }

    @GetMapping("/admin/summary")
    @PreAuthorize("hasRole('ADMIN')")
    public AttendanceSummary todaySummary() {
        return service.todaySummary();
    }

    @GetMapping("/me/monthly-summary")
    @PreAuthorize("hasRole('TEACHER')")
    public MonthlySummary monthlySummary(@RequestParam @Min(2000) @Max(2200) int year,
                                         @RequestParam @Min(1) @Max(12) int month) {
        return service.monthlySummary(year, month);
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('TEACHER')")
    public PageResponse<AttendanceRecord> mine(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String sort) {
        return service.mine(fromDate, toDate, pages.of(page, size, sort, ATTENDANCE_SORTS, "attendanceDate"));
    }

    @PostMapping("/me/in")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<AttendanceRecord> punchIn(@Valid @RequestBody LocationRequest request) {
        return ApiResponse.ok(service.punchIn(request), "IN time recorded");
    }

    @PostMapping("/me/out")
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<AttendanceRecord> punchOut(@Valid @RequestBody LocationRequest request) {
        return ApiResponse.ok(service.punchOut(request), "OUT time recorded");
    }

    @PostMapping("/admin/punch")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<AttendanceRecord> adminPunch(@Valid @RequestBody AdminPunchRequest request) {
        return ApiResponse.ok(service.adminPunch(request), "Teacher attendance recorded");
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<AttendanceRecord> search(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Long teacherId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String sort) {
        return service.search(fromDate, toDate, teacherId, status, search,
                pages.of(page, size, sort, ATTENDANCE_SORTS, "attendanceDate"));
    }

    @GetMapping("/reports")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> report(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(defaultValue = "xlsx") String format) {
        var records = service.report(fromDate, toDate);
        return switch (format.toLowerCase(java.util.Locale.ROOT)) {
            case "xlsx" -> ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=teacher-attendance.xlsx")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(reports.xlsx(records));
            case "pdf" -> ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=teacher-attendance.pdf")
                    .contentType(MediaType.APPLICATION_PDF)
                    .body(reports.pdf(records, fromDate, toDate));
            default -> throw new com.schoolmanagement.common.exception.BadRequestException("format must be xlsx or pdf");
        };
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public AttendanceRecord get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping(value = "/me/corrections", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('TEACHER')")
    public ApiResponse<CorrectionRecord> requestCorrection(
            @Valid @RequestPart("request") CorrectionRequest request,
            @RequestPart(value = "attachment", required = false) MultipartFile attachment) {
        return ApiResponse.ok(service.requestCorrection(request, attachment), "Correction request submitted");
    }

    @GetMapping("/me/corrections")
    @PreAuthorize("hasRole('TEACHER')")
    public PageResponse<CorrectionRecord> myCorrections(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return service.myCorrections(pages.of(page, size, "createdAt,desc", CORRECTION_SORTS, "createdAt"));
    }

    @GetMapping("/corrections")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<CorrectionRecord> correctionQueue(
            @RequestParam(defaultValue = "PENDING") CorrectionStatus status,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return service.correctionQueue(status, pages.of(page, size, "createdAt,desc", CORRECTION_SORTS, "createdAt"));
    }

    @PostMapping("/corrections/{id}/decision")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<CorrectionRecord> decideCorrection(
            @PathVariable Long id, @Valid @RequestBody CorrectionDecision decision) {
        return ApiResponse.ok(service.decideCorrection(id, decision), "Correction request reviewed");
    }
}
