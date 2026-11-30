package com.schoolmanagement.timetable;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.timetable.TimetableService.TimetableRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/timetable")
public class TimetableController {

    private final TimetableService service;

    public TimetableController(TimetableService service) {
        this.service = service;
    }

    /** Student (own), parent (?studentId=child). */
    @GetMapping("/student")
    @PreAuthorize("hasAnyRole('STUDENT','PARENT','TEACHER','ADMIN')")
    public List<TimetableEntry> student(@RequestParam(required = false) Long studentId) {
        return service.forStudent(studentId);
    }

    @GetMapping("/class")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<TimetableEntry> classTimetable(@RequestParam Long classId, @RequestParam Long sectionId) {
        return service.forClass(classId, sectionId);
    }

    /** Teacher: own timetable. Admin: ?teacherId=. */
    @GetMapping("/teacher")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<TimetableEntry> teacher(@RequestParam(required = false) Long teacherId) {
        return service.forTeacher(teacherId);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TimetableEntry> create(@Valid @RequestBody TimetableRequest r) {
        return ApiResponse.ok(service.create(r), "Period added");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TimetableEntry> update(@PathVariable Long id, @Valid @RequestBody TimetableRequest r) {
        return ApiResponse.ok(service.update(id, r), "Period updated");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Period removed");
    }
}
