package com.schoolmanagement.leave;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.leave.LeaveService.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/leaves")
public class LeaveController {

    private static final Map<String, String> SORTS = Map.of("createdAt", "createdAt", "fromDate", "fromDate");

    private final LeaveService service;
    private final PageHelper pages;

    public LeaveController(LeaveService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @PostMapping @PreAuthorize("hasAnyRole('STUDENT','TEACHER')")
    public ApiResponse<Map<String, Long>> apply(@Valid @RequestBody LeaveRequestDto r) {
        return ApiResponse.ok(Map.of("id", service.apply(r)), "Leave request submitted");
    }

    @GetMapping("/mine") @PreAuthorize("hasAnyRole('STUDENT','TEACHER')")
    public PageResponse<LeaveResponse> mine(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size,
                                            @RequestParam(required = false) String status) {
        return PageResponse.from(service.mine(status, pages.of(page, size, "createdAt,desc", SORTS, "createdAt")));
    }

    @GetMapping("/student/{studentId}") @PreAuthorize("hasAnyRole('PARENT','ADMIN','TEACHER')")
    public PageResponse<LeaveResponse> ofStudent(@PathVariable Long studentId, @RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "25") int size, @RequestParam(required = false) String status) {
        return PageResponse.from(service.ofStudent(studentId, status, pages.of(page, size, "createdAt,desc", SORTS, "createdAt")));
    }

    @GetMapping @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public PageResponse<LeaveResponse> queue(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size,
                                             @RequestParam(required = false) String status) {
        return PageResponse.from(service.queue(status, pages.of(page, size, "createdAt,desc", SORTS, "createdAt")));
    }

    @PostMapping("/{id}/decision") @PreAuthorize("hasAnyRole('ADMIN','TEACHER')")
    public ApiResponse<Void> decide(@PathVariable Long id, @Valid @RequestBody DecisionDto d) {
        service.decide(id, d);
        return ApiResponse.ok(null, "Leave request " + d.status().toLowerCase());
    }

    @PostMapping("/{id}/cancel") @PreAuthorize("hasAnyRole('STUDENT','TEACHER')")
    public ApiResponse<Void> cancel(@PathVariable Long id) {
        service.cancel(id);
        return ApiResponse.ok(null, "Leave request cancelled");
    }
}
