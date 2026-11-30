package com.schoolmanagement.examination;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.examination.ExamDtos.*;
import com.schoolmanagement.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class ExamController {

    private static final Map<String, String> SORTS = Map.of("name", "name", "startDate", "startDate");

    private final ExamService service;
    private final GradeService grades;
    private final PageHelper pages;

    public ExamController(ExamService service, GradeService grades, PageHelper pages) {
        this.service = service;
        this.grades = grades;
        this.pages = pages;
    }

    @GetMapping("/exams")
    public PageResponse<ExamResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                           @RequestParam(required = false) String sort, @RequestParam(required = false) String search) {
        return PageResponse.from(service.list(search, pages.of(page, size, sort == null ? "startDate,desc" : sort, SORTS, "startDate")));
    }

    @PostMapping("/exams") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ExamResponse> create(@Valid @RequestBody ExamRequest r) { return ApiResponse.ok(service.create(r), "Exam created"); }

    @PutMapping("/exams/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ExamResponse> update(@PathVariable Long id, @Valid @RequestBody ExamRequest r) { return ApiResponse.ok(service.update(id, r), "Exam updated"); }

    @DeleteMapping("/exams/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id) { service.delete(id); return ApiResponse.ok(null, "Exam deleted"); }

    @GetMapping("/exams/{id}/schedules")
    public List<ScheduleResponse> schedules(@PathVariable Long id, @RequestParam(required = false) Long classId,
                                            @RequestParam(required = false) Long studentId) {
        return service.schedules(id, classId, studentId);
    }

    @PostMapping("/exams/{id}/schedules") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> addSchedule(@PathVariable Long id, @Valid @RequestBody ScheduleRequest r) {
        service.addSchedule(id, r);
        return ApiResponse.ok(null, "Exam scheduled");
    }

    @DeleteMapping("/exam-schedules/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSchedule(@PathVariable Long id) { service.deleteSchedule(id); return ApiResponse.ok(null, "Schedule removed"); }

    @GetMapping("/exam-schedules/upcoming")
    public List<ScheduleResponse> upcoming(@RequestParam(required = false) Long studentId) { return service.upcoming(studentId); }

    @GetMapping("/exam-schedules/{id}/marks") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<MarkRow> roster(@PathVariable Long id, @RequestParam Long sectionId) { return service.roster(id, sectionId); }

    @PostMapping("/exam-schedules/{id}/marks") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Map<String, Object>> saveMarks(@PathVariable Long id, @Valid @RequestBody SaveMarksRequest r) {
        return ApiResponse.ok(service.saveMarks(id, r), r.publish() ? "Marks published" : "Marks saved as draft");
    }

    @GetMapping("/marks")
    public List<StudentMarkResponse> studentMarks(@RequestParam(required = false) Long studentId, @RequestParam(required = false) Long examId) {
        return service.studentMarks(studentId, examId);
    }

    @GetMapping("/grades")
    public List<GradeDto> grades() { return grades.list(CurrentUser.schoolId()); }

    @PutMapping("/grades") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<List<GradeDto>> saveGrades(@Valid @RequestBody List<@Valid GradeDto> body) {
        return ApiResponse.ok(grades.replace(CurrentUser.schoolId(), body), "Grading rules saved");
    }
}
