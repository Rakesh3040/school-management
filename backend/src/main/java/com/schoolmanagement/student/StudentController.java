package com.schoolmanagement.student;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.file.PhotoStorageService;
import com.schoolmanagement.student.StudentDtos.*;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/students")
public class StudentController {

    /** Only these client sort keys reach the database. */
    private static final Map<String, String> SORTS = Map.of(
            "name", "firstName", "admissionNumber", "admissionNumber", "rollNumber", "rollNumber",
            "status", "status", "createdAt", "createdAt", "classId", "classId", "sectionId", "sectionId");

    private final StudentService service;
    private final StudentBulkService bulk;
    private final PageHelper pages;

    public StudentController(StudentService service, StudentBulkService bulk, PageHelper pages) {
        this.service = service;
        this.bulk = bulk;
        this.pages = pages;
    }

    /** Result is already scoped by role: admin = school, teacher = assigned classes, parent = children, student = self. */
    @GetMapping
    public PageResponse<StudentListResponse> list(@RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "10") int size,
                                                  @RequestParam(required = false) String sort,
                                                  @RequestParam(required = false) String search,
                                                  @RequestParam(required = false) Long classId,
                                                  @RequestParam(required = false) Long sectionId,
                                                  @RequestParam(required = false) String status) {
        return PageResponse.from(service.search(search, classId, sectionId, status,
                pages.of(page, size, sort, SORTS, "firstName")));
    }

    @GetMapping("/{id}")
    public StudentResponse get(@PathVariable Long id) {
        return service.get(id);
    }

    @GetMapping("/{id}/photo")
    public ResponseEntity<Resource> photo(@PathVariable Long id) {
        PhotoStorageService.Photo photo = service.photo(id);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(photo.contentType()).body(photo.resource());
    }

    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> updatePhoto(@PathVariable Long id, @RequestPart("file") MultipartFile file) {
        service.updatePhoto(id, file);
        return ApiResponse.ok(null, "Student photo saved");
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<StudentResponse> create(@Valid @RequestBody StudentRequest r) {
        return ApiResponse.ok(service.create(r), "Student created successfully");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<StudentResponse> update(@PathVariable Long id, @Valid @RequestBody StudentRequest r) {
        return ApiResponse.ok(service.update(id, r), "Student updated successfully");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Student deleted successfully");
    }

    @PostMapping("/{id}/parents")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> linkParent(@PathVariable Long id, @Valid @RequestBody LinkParentRequest r) {
        service.linkParent(id, r);
        return ApiResponse.ok(null, "Parent linked");
    }

    @DeleteMapping("/{id}/parents/{parentId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> unlinkParent(@PathVariable Long id, @PathVariable Long parentId) {
        service.unlinkParent(id, parentId);
        return ApiResponse.ok(null, "Parent unlinked");
    }

    @PostMapping("/{id}/account")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> createAccount(@PathVariable Long id) {
        service.createAccount(id);
        return ApiResponse.ok(null, "Login account created");
    }

    /** dryRun=true (default) validates and reports errors; dryRun=false inserts the valid rows. */
    @PostMapping(value = "/bulk", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public BulkResult bulk(@RequestPart("file") MultipartFile file, @RequestParam(defaultValue = "true") boolean dryRun) {
        return bulk.importCsv(file, dryRun);
    }

    @GetMapping("/bulk/template")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> template() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=students-template.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(StudentBulkService.TEMPLATE.getBytes(StandardCharsets.UTF_8));
    }
}
