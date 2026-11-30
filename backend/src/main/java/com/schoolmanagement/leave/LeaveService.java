package com.schoolmanagement.leave;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class LeaveService {

    public record LeaveRequestDto(@NotBlank String leaveType, @NotNull LocalDate fromDate, @NotNull LocalDate toDate,
                                  @NotBlank String reason, String attachmentUrl) {}
    public record DecisionDto(@NotBlank String status, String remarks) {}

    private final LeaveRepository repo;
    private final UserRepository users;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationPublisher notifier;

    public LeaveService(LeaveRepository repo, UserRepository users, AccessGuard guard, AuditService audit, NotificationPublisher notifier) {
        this.repo = repo;
        this.users = users;
        this.guard = guard;
        this.audit = audit;
        this.notifier = notifier;
    }

    public Long apply(LeaveRequestDto r) {
        AuthUser u = CurrentUser.get();
        if (u.role() != Role.STUDENT && u.role() != Role.TEACHER) throw new AccessDeniedException("Only students and teachers apply for leave");
        if (r.toDate().isBefore(r.fromDate())) throw new BadRequestException("End date is before start date");
        LeaveRequest l = new LeaveRequest();
        l.setSchoolId(u.schoolId());
        l.setUserId(u.id());
        l.setLeaveType(r.leaveType());
        l.setFromDate(r.fromDate());
        l.setToDate(r.toDate());
        l.setReason(r.reason().trim());
        l.setAttachmentUrl(r.attachmentUrl());
        l = repo.save(l);
        audit.logChange("CREATE", "LeaveRequest", l.getId(), null, snapshot(l));
        notifier.publish(u.schoolId(), users.findIdsBySchoolAndRole(u.schoolId(), Role.ADMIN), "Leave request",
                u.fullName() + " applied for leave (" + r.fromDate() + " to " + r.toDate() + ").", NotificationType.LEAVE);
        return l.getId();
    }

    @Transactional(readOnly = true)
    public Page<LeaveResponse> mine(String status, Pageable p) {
        return repo.forUser(CurrentUser.id(), status == null ? "" : status, p);
    }

    /** Parent: leave status of one child. */
    @Transactional(readOnly = true)
    public Page<LeaveResponse> ofStudent(Long studentId, String status, Pageable p) {
        guard.loadStudent(studentId);
        return users.findByRoleAndProfileId(Role.STUDENT, studentId)
                .map(acc -> repo.forUser(acc.getId(), status == null ? "" : status, p)).orElse(Page.empty(p));
    }

    /** Approval queue: admin = everything, teacher = own class's students. */
    @Transactional(readOnly = true)
    public Page<LeaveResponse> queue(String status, Pageable p) {
        AuthUser u = CurrentUser.get();
        String s = status == null ? "" : status;
        return u.role() == Role.ADMIN ? repo.forSchool(u.schoolId(), s, p) : repo.forClassTeacher(u.schoolId(), u.profileId(), s, p);
    }

    public void decide(Long id, DecisionDto d) {
        AuthUser u = CurrentUser.get();
        if (!List.of("APPROVED", "REJECTED").contains(d.status())) throw new BadRequestException("Status must be APPROVED or REJECTED");
        LeaveRequest l = repo.findByIdAndSchoolId(id, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Leave request", id));
        if (u.role() == Role.TEACHER && !repo.isStudentLeaveOfClassTeacher(id, u.profileId())) {
            throw new AccessDeniedException("This leave request is outside your class");
        }
        if (l.getUserId().equals(u.id())) throw new AccessDeniedException("You cannot decide your own leave");
        if (!"PENDING".equals(l.getStatus())) throw new BadRequestException("This request has already been " + l.getStatus().toLowerCase());
        LeaveAuditSnapshot old = snapshot(l);
        l.setStatus(d.status());
        l.setRemarks(d.remarks());
        l.setApprovedBy(u.id());
        l.setApprovedAt(LocalDateTime.now());
        audit.logChange("APPROVE_LEAVE", "LeaveRequest", id, old, snapshot(l));
        notifier.publish(u.schoolId(), List.of(l.getUserId()), "Leave " + d.status().toLowerCase(),
                "Your leave from " + l.getFromDate() + " to " + l.getToDate() + " was " + d.status().toLowerCase() + ".", NotificationType.LEAVE);
    }

    public void cancel(Long id) {
        LeaveRequest l = repo.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Leave request", id));
        if (!l.getUserId().equals(CurrentUser.id())) throw new AccessDeniedException("Not your leave request");
        if (!"PENDING".equals(l.getStatus())) throw new BadRequestException("Only pending requests can be cancelled");
        LeaveAuditSnapshot old = snapshot(l);
        l.setStatus("CANCELLED");
        audit.logChange("UPDATE", "LeaveRequest", id, old, snapshot(l));
    }

    private static LeaveAuditSnapshot snapshot(LeaveRequest l) {
        return new LeaveAuditSnapshot(l.getUserId(), l.getLeaveType(), l.getFromDate(), l.getToDate(), l.getReason(),
                l.getAttachmentUrl(), l.getStatus(), l.getRemarks(), l.getApprovedBy(), l.getApprovedAt());
    }

    private record LeaveAuditSnapshot(Long userId, String leaveType, LocalDate fromDate, LocalDate toDate,
                                      String reason, String attachmentUrl, String status, String remarks,
                                      Long approvedBy, LocalDateTime approvedAt) {}
}
