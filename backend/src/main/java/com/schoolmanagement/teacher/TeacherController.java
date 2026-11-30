package com.schoolmanagement.teacher;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.file.PhotoStorageService;
import com.schoolmanagement.teacher.TeacherDtos.*;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class TeacherController {

    private static final Map<String, String> SORTS = Map.of("name", "firstName", "code", "employeeCode",
            "department", "department", "status", "status", "createdAt", "createdAt");

    private final TeacherService service;
    private final PageHelper pages;

    public TeacherController(TeacherService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @GetMapping("/teachers")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<TeacherResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                              @RequestParam(required = false) String sort, @RequestParam(required = false) String search,
                                              @RequestParam(required = false) String status) {
        return PageResponse.from(service.search(search, status, pages.of(page, size, sort, SORTS, "firstName")));
    }

    /** Active teachers for dropdowns (a school has hundreds, not thousands). */
    @GetMapping("/teachers/options")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public List<TeacherResponse> options() {
        return service.options();
    }

    @GetMapping("/teachers/me/scope")
    @PreAuthorize("hasRole('TEACHER')")
    public TeacherService.Scope myScope() {
        return service.myScope();
    }

    @GetMapping("/teachers/me")
    @PreAuthorize("hasRole('TEACHER')")
    public TeacherResponse myProfile() {
        return service.myProfile();
    }

    @GetMapping("/teachers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public TeacherResponse get(@PathVariable Long id) {
        return service.get(id);
    }

    @GetMapping("/teachers/{id}/photo")
    public ResponseEntity<Resource> photo(@PathVariable Long id) {
        PhotoStorageService.Photo photo = service.photo(id);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(photo.contentType()).body(photo.resource());
    }

    @PostMapping(value = "/teachers/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> updatePhoto(@PathVariable Long id, @RequestPart("file") MultipartFile file) {
        service.updatePhoto(id, file);
        return ApiResponse.ok(null, "Teacher photo saved");
    }

    @PostMapping("/teachers")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TeacherResponse> create(@Valid @RequestBody TeacherRequest r) {
        return ApiResponse.ok(service.create(r), "Teacher created successfully");
    }

    @PutMapping("/teachers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TeacherResponse> update(@PathVariable Long id, @Valid @RequestBody TeacherRequest r) {
        return ApiResponse.ok(service.update(id, r), "Teacher updated successfully");
    }

    @DeleteMapping("/teachers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Teacher deleted successfully");
    }

    // ---------------- teacher-subject-class-section mapping
    @GetMapping("/teacher-subjects")
    @PreAuthorize("hasRole('ADMIN')")
    public List<TeacherSubjectResponse> mappings(@RequestParam(required = false) Long teacherId) {
        return service.listMappings(teacherId);
    }

    @GetMapping("/teacher-subjects/page")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<TeacherSubjectResponse> pageMappings(@RequestParam(defaultValue = "0") int page,
                                                             @RequestParam(defaultValue = "10") int size,
                                                             @RequestParam(required = false) Long teacherId) {
        return PageResponse.from(service.pageMappings(teacherId, pages.of(page, size, null, Map.of(), "id")));
    }

    @PostMapping("/teacher-subjects")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TeacherSubjectResponse> addMapping(@Valid @RequestBody TeacherSubjectRequest r) {
        return ApiResponse.ok(service.addMapping(r), "Assignment saved");
    }

    @DeleteMapping("/teacher-subjects/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> removeMapping(@PathVariable Long id) {
        service.removeMapping(id);
        return ApiResponse.ok(null, "Assignment removed");
    }
}
