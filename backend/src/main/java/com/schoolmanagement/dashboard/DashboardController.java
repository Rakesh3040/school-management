package com.schoolmanagement.dashboard;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    /** Role-aware: admin / teacher / student; parents pass ?studentId= for the selected child. */
    @GetMapping
    public Map<String, Object> dashboard(@RequestParam(required = false) Long studentId) {
        return service.forCurrentUser(studentId);
    }
}
