package com.schoolmanagement.parent;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.parent.ParentDtos.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/parents")
public class ParentController {

    private static final Map<String, String> SORTS = Map.of("name", "firstName", "code", "parentCode",
            "status", "status", "createdAt", "createdAt");

    private final ParentService service;
    private final PageHelper pages;

    public ParentController(ParentService service, PageHelper pages) {
        this.service = service;
        this.pages = pages;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<ParentResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size,
                                             @RequestParam(required = false) String sort, @RequestParam(required = false) String search,
                                             @RequestParam(required = false) String status) {
        return PageResponse.from(service.search(search, status, pages.of(page, size, sort, SORTS, "firstName")));
    }

    @GetMapping("/me/children")
    @PreAuthorize("hasRole('PARENT')")
    public List<ChildResponse> myChildren() {
        return service.myChildren();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ParentResponse get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ParentResponse> create(@Valid @RequestBody ParentRequest r) {
        return ApiResponse.ok(service.create(r), "Parent created successfully");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ParentResponse> update(@PathVariable Long id, @Valid @RequestBody ParentRequest r) {
        return ApiResponse.ok(service.update(id, r), "Parent updated successfully");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.ok(null, "Parent deleted successfully");
    }
}
