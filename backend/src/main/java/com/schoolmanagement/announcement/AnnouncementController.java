package com.schoolmanagement.announcement;

import com.schoolmanagement.announcement.AnnouncementService.*;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/announcements")
public class AnnouncementController {

    private static final Map<String, String> SORTS = Map.of("startDate", "startDate", "title", "title", "createdAt", "createdAt");

    private final AnnouncementService service;
    private final PageHelper pages;

    public AnnouncementController(AnnouncementService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @GetMapping
    public PageResponse<AnnouncementResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                   @RequestParam(required = false) String sort) {
        return PageResponse.from(service.list(pages.of(page, size, sort == null ? "createdAt,desc" : sort, SORTS, "createdAt")));
    }

    @PostMapping @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Map<String, Long>> create(@Valid @RequestBody AnnouncementRequest r) {
        return ApiResponse.ok(Map.of("id", service.create(r)), "Announcement published");
    }

    @PutMapping("/{id}") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> update(@PathVariable Long id, @Valid @RequestBody AnnouncementRequest r) {
        service.update(id, r);
        return ApiResponse.ok(null, "Announcement updated");
    }

    @DeleteMapping("/{id}") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Announcement deleted");
    }
}
