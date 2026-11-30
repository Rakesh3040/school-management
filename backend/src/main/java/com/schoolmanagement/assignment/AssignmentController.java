package com.schoolmanagement.assignment;

import com.schoolmanagement.assignment.AssignmentService.*;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/assignments")
public class AssignmentController {

    private static final Map<String, String> SORTS = Map.of("dueDate", "dueDate", "title", "title", "createdAt", "createdAt");

    private final AssignmentService service;
    private final PageHelper pages;

    public AssignmentController(AssignmentService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @GetMapping
    public PageResponse<AssignmentListResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size,
                                                     @RequestParam(required = false) String sort, @RequestParam(required = false) Long studentId,
                                                     @RequestParam(required = false) Long classId, @RequestParam(required = false) Long sectionId,
                                                     @RequestParam(required = false) Long subjectId, @RequestParam(required = false) String search) {
        return PageResponse.from(service.list(studentId, classId, sectionId, subjectId, search,
                pages.of(page, size, sort == null ? "dueDate,desc" : sort, SORTS, "dueDate")));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Map<String, Long>> create(@Valid @RequestBody AssignmentRequest r) {
        return ApiResponse.ok(Map.of("id", service.create(r)), "Assignment created");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> update(@PathVariable Long id, @Valid @RequestBody AssignmentRequest r) {
        service.update(id, r);
        return ApiResponse.ok(null, "Assignment updated");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Assignment deleted");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public AssignmentInfo info(@PathVariable Long id) {
        return service.info(id);
    }

    @GetMapping("/{id}/submissions")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<SubmissionRow> submissions(@PathVariable Long id) {
        return service.submissionsOf(id);
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<Void> submit(@PathVariable Long id, @RequestBody SubmitRequest r) {
        service.submit(id, r);
        return ApiResponse.ok(null, "Assignment submitted");
    }

    @PostMapping("/{id}/grade")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> grade(@PathVariable Long id, @Valid @RequestBody GradeRequest r) {
        service.grade(id, r);
        return ApiResponse.ok(null, r.returnToStudent() ? "Assignment returned" : "Marks saved");
    }
}
