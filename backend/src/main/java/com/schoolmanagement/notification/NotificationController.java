package com.schoolmanagement.notification;

import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.security.CurrentUser;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

/** A user can only ever see and update their own notifications. */
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {

    public record NotificationResponse(Long id, String title, String message, String type, boolean read, LocalDateTime createdAt) {}

    private static final Map<String, String> SORTS = Map.of("createdAt", "createdAt");

    private final NotificationRepository repo;
    private final PageHelper pages;

    public NotificationController(NotificationRepository repo, PageHelper pages) {
        this.repo = repo;
        this.pages = pages;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size,
                                                   @RequestParam(defaultValue = "false") boolean unreadOnly) {
        var pageable = pages.of(page, size, "createdAt,desc", SORTS, "createdAt");
        return PageResponse.from(repo.findForUser(CurrentUser.id(), unreadOnly, pageable)
                .map(n -> new NotificationResponse(n.getId(), n.getTitle(), n.getMessage(), n.getType(), n.isReadStatus(), n.getCreatedAt())));
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount() {
        return Map.of("count", repo.countByUserIdAndReadStatusFalse(CurrentUser.id()));
    }

    @PostMapping("/{id}/read")
    @Transactional
    public ApiResponse<Void> read(@PathVariable Long id) {
        repo.markRead(id, CurrentUser.id());
        return ApiResponse.ok(null, "Marked as read");
    }

    @PostMapping("/read-all")
    @Transactional
    public ApiResponse<Void> readAll() {
        repo.markAllRead(CurrentUser.id());
        return ApiResponse.ok(null, "All notifications marked as read");
    }
}
