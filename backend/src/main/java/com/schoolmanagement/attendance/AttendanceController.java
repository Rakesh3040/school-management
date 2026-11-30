package com.schoolmanagement.attendance;

import com.schoolmanagement.attendance.AttendanceDtos.*;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.web.PageHelper;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/attendance")
public class AttendanceController {

    private final AttendanceService service;
    private final PageHelper pages;

    public AttendanceController(AttendanceService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    /** Class roster with the status already marked for a date (teacher / admin). */
    @GetMapping("/class/{classId}/section/{sectionId}")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<AttendanceRow> roster(@PathVariable Long classId, @PathVariable Long sectionId,
                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.roster(classId, sectionId, date);
    }

    @GetMapping("/class/{classId}/section/{sectionId}/page")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public RosterPage rosterPage(@PathVariable Long classId, @PathVariable Long sectionId,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                 @RequestParam(defaultValue = "") String search,
                                 @RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "10") int size) {
        return service.rosterPage(classId, sectionId, date, search, pages.of(page, size, null, java.util.Map.of(), "rollNumber"));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Map<String, Object>> mark(@Valid @RequestBody MarkRequest r) {
        return ApiResponse.ok(service.mark(r), "Attendance saved");
    }

    /** Student: own (studentId ignored). Parent: child. Teacher/admin: any student in scope. Date range required. */
    @GetMapping
    public StudentAttendance forStudent(@RequestParam(required = false) Long studentId,
                                        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
                                        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return service.forStudent(studentId, fromDate, toDate);
    }
}
