package com.schoolmanagement.academic;

import com.schoolmanagement.academic.AcademicDtos.*;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Reads are open to any signed-in user (needed for dropdowns); writes are admin-only. */
@RestController
@RequestMapping("/api/v1")
public class AcademicController {

    private static final Map<String, String> CLASS_SORT = Map.of("name", "name", "displayOrder", "displayOrder");
    private static final Map<String, String> SECTION_SORT = Map.of("name", "name", "classId", "classId");
    private static final Map<String, String> SUBJECT_SORT = Map.of("name", "subjectName", "code", "subjectCode", "status", "status");
    private static final Map<String, String> YEAR_SORT = Map.of("name", "name", "startDate", "startDate", "endDate", "endDate");

    private final AcademicService service;
    private final PageHelper pages;

    public AcademicController(AcademicService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    // ---------------- options for dropdowns
    @GetMapping("/academic-years/options")
    public List<Option> yearOptions() { return service.yearOptions(CurrentUser.schoolId()); }

    @GetMapping("/classes/options")
    public List<Option> classOptions() { return service.classOptions(CurrentUser.schoolId()); }

    @GetMapping("/sections/options")
    public List<Option> sectionOptions(@RequestParam(required = false) Long classId) {
        List<Option> all = service.sectionOptions(CurrentUser.schoolId());
        return classId == null ? all : all.stream().filter(o -> classId.equals(o.parentId())).toList();
    }

    @GetMapping("/subjects/options")
    public List<Option> subjectOptions(@RequestParam(required = false) Long classId) {
        List<Option> all = service.subjectOptions(CurrentUser.schoolId());
        return classId == null ? all : all.stream().filter(o -> o.parentId() == null || classId.equals(o.parentId())).toList();
    }

    // ---------------- academic years
    @GetMapping("/academic-years")
    public List<YearResponse> years() { return service.listYears(); }

    @GetMapping("/academic-years/page")
    public PageResponse<YearResponse> pageYears(@RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "10") int size,
                                                @RequestParam(required = false) String sort) {
        return PageResponse.from(service.pageYears(pages.of(page, size, sort, YEAR_SORT, "startDate")));
    }

    @PostMapping("/academic-years") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<YearResponse> createYear(@Valid @RequestBody YearRequest r) { return ApiResponse.ok(service.createYear(r), "Academic year created"); }

    @PutMapping("/academic-years/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<YearResponse> updateYear(@PathVariable Long id, @Valid @RequestBody YearRequest r) { return ApiResponse.ok(service.updateYear(id, r), "Academic year updated"); }

    @DeleteMapping("/academic-years/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteYear(@PathVariable Long id) { service.deleteYear(id); return ApiResponse.ok(null, "Academic year deleted"); }

    // ---------------- classes
    @GetMapping("/classes")
    public PageResponse<ClassResponse> classes(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                               @RequestParam(required = false) String sort, @RequestParam(defaultValue = "") String search) {
        return PageResponse.from(service.listClasses(search.trim(), pages.of(page, size, sort, CLASS_SORT, "displayOrder")));
    }

    @PostMapping("/classes") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ClassResponse> createClass(@Valid @RequestBody ClassRequest r) { return ApiResponse.ok(service.createClass(r), "Class created"); }

    @PutMapping("/classes/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ClassResponse> updateClass(@PathVariable Long id, @Valid @RequestBody ClassRequest r) { return ApiResponse.ok(service.updateClass(id, r), "Class updated"); }

    @DeleteMapping("/classes/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteClass(@PathVariable Long id) { service.deleteClass(id); return ApiResponse.ok(null, "Class deleted"); }

    // ---------------- sections
    @GetMapping("/sections")
    public PageResponse<SectionResponse> sections(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                  @RequestParam(required = false) String sort, @RequestParam(required = false) Long classId,
                                                  @RequestParam(defaultValue = "") String search) {
        return PageResponse.from(service.listSections(classId, search.trim(), pages.of(page, size, sort, SECTION_SORT, "classId")));
    }

    @PostMapping("/sections") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SectionResponse> createSection(@Valid @RequestBody SectionRequest r) { return ApiResponse.ok(service.createSection(r), "Section created"); }

    @PutMapping("/sections/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SectionResponse> updateSection(@PathVariable Long id, @Valid @RequestBody SectionRequest r) { return ApiResponse.ok(service.updateSection(id, r), "Section updated"); }

    @DeleteMapping("/sections/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSection(@PathVariable Long id) { service.deleteSection(id); return ApiResponse.ok(null, "Section deleted"); }

    // ---------------- subjects
    @GetMapping("/subjects")
    public PageResponse<SubjectResponse> subjects(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                  @RequestParam(required = false) String sort, @RequestParam(required = false) Long classId,
                                                  @RequestParam(defaultValue = "") String search) {
        return PageResponse.from(service.listSubjects(classId, search.trim(), pages.of(page, size, sort, SUBJECT_SORT, "subjectName")));
    }

    @PostMapping("/subjects") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SubjectResponse> createSubject(@Valid @RequestBody SubjectRequest r) { return ApiResponse.ok(service.createSubject(r), "Subject created"); }

    @PutMapping("/subjects/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SubjectResponse> updateSubject(@PathVariable Long id, @Valid @RequestBody SubjectRequest r) { return ApiResponse.ok(service.updateSubject(id, r), "Subject updated"); }

    @DeleteMapping("/subjects/{id}") @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> deleteSubject(@PathVariable Long id) { service.deleteSubject(id); return ApiResponse.ok(null, "Subject deleted"); }
}
