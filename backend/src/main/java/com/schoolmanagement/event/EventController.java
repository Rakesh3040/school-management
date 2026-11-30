package com.schoolmanagement.event;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.user.Role;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/events")
public class EventController {

    public record EventRequest(@NotBlank String title, String description, @NotNull LocalDate eventDate, LocalTime startTime,
                               LocalTime endTime, String location, String targetAudience, String status) {}
    public record EventResponse(Long id, String title, String description, LocalDate eventDate, LocalTime startTime, LocalTime endTime,
                                String location, String targetAudience, String status) {}

    private static final Map<String, String> SORTS = Map.of("eventDate", "eventDate", "title", "title");

    private final EventRepository repo;
    private final PageHelper pages;
    private final AuditService audit;

    public EventController(EventRepository repo, PageHelper pages, AuditService audit) {
        this.repo = repo;
        this.pages = pages;
        this.audit = audit;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<EventResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                            @RequestParam(required = false) String sort, @RequestParam(defaultValue = "false") boolean upcomingOnly) {
        AuthUser u = CurrentUser.get();
        String audience = switch (u.role()) { case STUDENT -> "STUDENTS"; case TEACHER -> "TEACHERS"; case PARENT -> "PARENTS"; case ADMIN -> "ADMINS"; };
        var pageable = pages.of(page, size, sort == null ? "eventDate,asc" : sort, SORTS, "eventDate");
        return PageResponse.from(repo.visible(u.schoolId(), u.role() == Role.ADMIN, audience, upcomingOnly, LocalDate.now(), pageable).map(EventController::toDto));
    }

    @PostMapping @PreAuthorize("hasRole('ADMIN')") @Transactional
    public ApiResponse<EventResponse> create(@Valid @RequestBody EventRequest r) {
        SchoolEvent e = new SchoolEvent();
        e.setSchoolId(CurrentUser.schoolId());
        apply(e, r);
        e = repo.save(e);
        audit.logChange("CREATE", "Event", e.getId(), null, toDto(e));
        return ApiResponse.ok(toDto(e), "Event created");
    }

    @PutMapping("/{id}") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public ApiResponse<EventResponse> update(@PathVariable Long id, @Valid @RequestBody EventRequest r) {
        SchoolEvent e = repo.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Event", id));
        EventResponse old = toDto(e);
        apply(e, r);
        audit.logChange("UPDATE", "Event", id, old, toDto(e));
        return ApiResponse.ok(toDto(e), "Event updated");
    }

    @DeleteMapping("/{id}") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public ApiResponse<Void> delete(@PathVariable Long id) {
        SchoolEvent e = repo.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Event", id));
        EventResponse old = toDto(e);
        repo.delete(e);
        audit.logChange("DELETE", "Event", id, old, null);
        return ApiResponse.ok(null, "Event deleted");
    }

    private void apply(SchoolEvent e, EventRequest r) {
        e.setTitle(r.title().trim());
        e.setDescription(r.description());
        e.setEventDate(r.eventDate());
        e.setStartTime(r.startTime());
        e.setEndTime(r.endTime());
        e.setLocation(r.location());
        e.setTargetAudience(r.targetAudience() == null || r.targetAudience().isBlank() ? "ALL" : r.targetAudience());
        e.setStatus(r.status() == null || r.status().isBlank() ? "SCHEDULED" : r.status());
    }

    private static EventResponse toDto(SchoolEvent e) {
        return new EventResponse(e.getId(), e.getTitle(), e.getDescription(), e.getEventDate(), e.getStartTime(), e.getEndTime(),
                e.getLocation(), e.getTargetAudience(), e.getStatus());
    }
}
