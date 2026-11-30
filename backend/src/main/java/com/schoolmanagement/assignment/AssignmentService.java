package com.schoolmanagement.assignment;

import com.schoolmanagement.assignment.AssignmentRepositories.*;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class AssignmentService {

    public record AssignmentRequest(@NotBlank String title, String description, @NotNull Long subjectId,
                                    @NotNull Long classId, @NotNull Long sectionId, @NotNull LocalDate dueDate,
                                    @NotNull @Min(1) @Max(1000) Integer maxMarks, String attachmentUrl, Long teacherId) {}
    public record SubmitRequest(String remarks, String attachmentUrl) {}
    public record GradeRequest(@NotNull Long studentId, @NotNull BigDecimal marks, String feedback, boolean returnToStudent) {}

    private final AssignmentRepository assignments;
    private final SubmissionRepository submissions;
    private final StudentRepository students;
    private final UserRepository users;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationPublisher notifier;

    public AssignmentService(AssignmentRepository assignments, SubmissionRepository submissions, StudentRepository students,
                             UserRepository users, AccessGuard guard, AuditService audit, NotificationPublisher notifier) {
        this.assignments = assignments;
        this.submissions = submissions;
        this.students = students;
        this.users = users;
        this.guard = guard;
        this.audit = audit;
        this.notifier = notifier;
    }

    @Transactional(readOnly = true)
    public Page<AssignmentListResponse> list(Long studentId, Long classId, Long sectionId, Long subjectId, String search, Pageable p) {
        AuthUser u = CurrentUser.get();
        String s = search == null ? "" : search.trim().toLowerCase();
        String like = "%" + s + "%";
        if (u.role() == Role.STUDENT || u.role() == Role.PARENT) {
            Student st = guard.loadStudent(guard.resolveStudentId(studentId));
            if (st.getClassId() == null || st.getSectionId() == null) return Page.empty(p);
            return assignments.searchForStudent(u.schoolId(), st.getId(), st.getClassId(), st.getSectionId(), subjectId, s, like, p);
        }
        Long teacherId = u.role() == Role.TEACHER ? u.profileId() : null;
        return assignments.searchForStaff(u.schoolId(), teacherId, classId, sectionId, subjectId, s, like, p);
    }

    public Long create(AssignmentRequest r) {
        AuthUser u = CurrentUser.get();
        guard.assertCanTeachSubject(r.classId(), r.sectionId(), r.subjectId());
        Long teacherId = u.role() == Role.TEACHER ? u.profileId() : r.teacherId();
        if (teacherId == null) throw new BadRequestException("teacherId is required when an administrator creates an assignment");
        if (r.dueDate().isBefore(LocalDate.now())) throw new BadRequestException("Due date cannot be in the past");
        Assignment a = new Assignment();
        a.setSchoolId(u.schoolId());
        a.setTeacherId(teacherId);
        a.setAssignedDate(LocalDate.now());
        apply(a, r);
        a = assignments.save(a);
        audit.logChange("CREATE", "Assignment", a.getId(), null, snapshot(a));
        notifier.toStudentsAndParents(u.schoolId(), students.findActiveIdsByClassSection(u.schoolId(), r.classId(), r.sectionId()),
                "New assignment", a.getTitle() + " is due on " + a.getDueDate() + ".", NotificationType.ASSIGNMENT);
        return a.getId();
    }

    public void update(Long id, AssignmentRequest r) {
        Assignment a = ownedAssignment(id);
        guard.assertCanTeachSubject(r.classId(), r.sectionId(), r.subjectId());
        AssignmentInfo old = snapshot(a);
        apply(a, r);
        audit.logChange("UPDATE", "Assignment", id, old, snapshot(a));
    }

    public void delete(Long id) {
        Assignment a = ownedAssignment(id);
        if (!submissions.rows(a.getSchoolId(), id, a.getClassId(), a.getSectionId()).stream().allMatch(x -> x.submissionId() == null)) {
            throw new BadRequestException("This assignment already has submissions and cannot be deleted");
        }
        AssignmentInfo old = snapshot(a);
        assignments.delete(a);
        audit.logChange("DELETE", "Assignment", id, old, null);
    }

    @Transactional(readOnly = true)
    public List<SubmissionRow> submissionsOf(Long assignmentId) {
        Assignment a = ownedAssignment(assignmentId);
        return submissions.rows(a.getSchoolId(), assignmentId, a.getClassId(), a.getSectionId());
    }

    public void submit(Long assignmentId, SubmitRequest r) {
        AuthUser u = CurrentUser.get();
        if (u.role() != Role.STUDENT) throw new AccessDeniedException("Only students submit assignments");
        Assignment a = assignments.findByIdAndSchoolId(assignmentId, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Assignment", assignmentId));
        Student s = guard.loadStudent(u.profileId());
        if (!a.getClassId().equals(s.getClassId()) || !a.getSectionId().equals(s.getSectionId())) {
            throw new AccessDeniedException("This assignment is not assigned to your class");
        }
        AssignmentSubmission sb = submissions.findByAssignmentIdAndStudentId(assignmentId, s.getId()).orElseGet(() -> {
            AssignmentSubmission n = new AssignmentSubmission();
            n.setSchoolId(u.schoolId());
            n.setAssignmentId(assignmentId);
            n.setStudentId(s.getId());
            return n;
        });
        if ("GRADED".equals(sb.getStatus())) throw new BadRequestException("This submission has already been graded");
        sb.setSubmittedAt(LocalDateTime.now());
        sb.setStatus(LocalDate.now().isAfter(a.getDueDate()) ? "LATE" : "SUBMITTED");
        sb.setRemarks(r.remarks());
        sb.setAttachmentUrl(r.attachmentUrl());
        submissions.save(sb);
    }

    public void grade(Long assignmentId, GradeRequest r) {
        Assignment a = ownedAssignment(assignmentId);
        AssignmentSubmission sb = submissions.findByAssignmentIdAndStudentId(assignmentId, r.studentId())
                .orElseThrow(() -> new BadRequestException("The student has not submitted this assignment"));
        if (r.marks().signum() < 0 || r.marks().compareTo(BigDecimal.valueOf(a.getMaxMarks())) > 0) {
            throw new BadRequestException("Marks must be between 0 and " + a.getMaxMarks());
        }
        SubmissionAuditSnapshot old = new SubmissionAuditSnapshot(sb.getMarks(), sb.getFeedback(), sb.getStatus(),
                sb.getRemarks(), sb.getSubmittedAt());
        sb.setMarks(r.marks());
        sb.setFeedback(r.feedback());
        sb.setStatus(r.returnToStudent() ? "RETURNED" : "GRADED");
        audit.logChange("MARK_UPDATE", "AssignmentSubmission", sb.getId(), old,
                new SubmissionAuditSnapshot(sb.getMarks(), sb.getFeedback(), sb.getStatus(), sb.getRemarks(), sb.getSubmittedAt()));
        users.findByRoleAndProfileId(Role.STUDENT, r.studentId()).ifPresent(user ->
                notifier.publish(a.getSchoolId(), List.of(user.getId()), "Assignment " + (r.returnToStudent() ? "returned" : "graded"),
                        a.getTitle() + ": " + r.marks() + "/" + a.getMaxMarks(), NotificationType.ASSIGNMENT));
    }

    public record AssignmentInfo(Long id, String title, String description, Integer maxMarks, LocalDate dueDate,
                                 Long classId, Long sectionId, Long subjectId, String attachmentUrl) {}

    @Transactional(readOnly = true)
    public AssignmentInfo info(Long id) {
        Assignment a = ownedAssignment(id);
        return snapshot(a);
    }

    private static AssignmentInfo snapshot(Assignment a) {
        return new AssignmentInfo(a.getId(), a.getTitle(), a.getDescription(), a.getMaxMarks(), a.getDueDate(),
                a.getClassId(), a.getSectionId(), a.getSubjectId(), a.getAttachmentUrl());
    }

    private record SubmissionAuditSnapshot(BigDecimal marks, String feedback, String status, String remarks,
                                           LocalDateTime submittedAt) {}

    private Assignment ownedAssignment(Long id) {
        AuthUser u = CurrentUser.get();
        Assignment a = assignments.findByIdAndSchoolId(id, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Assignment", id));
        if (u.role() == Role.ADMIN) return a;
        if (u.role() == Role.TEACHER && a.getTeacherId().equals(u.profileId())) return a;
        throw new AccessDeniedException("This is not your assignment");
    }

    private void apply(Assignment a, AssignmentRequest r) {
        a.setTitle(r.title().trim());
        a.setDescription(r.description());
        a.setSubjectId(r.subjectId());
        a.setClassId(r.classId());
        a.setSectionId(r.sectionId());
        a.setDueDate(r.dueDate());
        a.setMaxMarks(r.maxMarks());
        a.setAttachmentUrl(r.attachmentUrl());
    }
}
