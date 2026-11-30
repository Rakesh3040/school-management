package com.schoolmanagement.announcement;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.parent.ParentService;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.teacher.TeacherSubjectRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Transactional
public class AnnouncementService {

    private static final Set<String> AUDIENCES = Set.of("ALL", "STUDENTS", "TEACHERS", "PARENTS", "CLASS", "SECTION");

    public record AnnouncementRequest(@NotBlank String title, String description, @NotNull String targetAudience, Long classId,
                                      Long sectionId, @NotNull LocalDate startDate, LocalDate endDate, String attachmentUrl, String status) {}
    public record AnnouncementResponse(Long id, String title, String description, String targetAudience, Long classId, Long sectionId,
                                       LocalDate startDate, LocalDate endDate, String attachmentUrl, String status, LocalDateTime createdAt) {}

    private final AnnouncementRepository repo;
    private final UserRepository users;
    private final StudentRepository students;
    private final TeacherSubjectRepository teacherSubjects;
    private final ParentService parentService;
    private final AccessGuard guard;
    private final NotificationPublisher notifier;
    private final AuditService audit;
    private final EntityManager em;

    public AnnouncementService(AnnouncementRepository repo, UserRepository users, StudentRepository students,
                               TeacherSubjectRepository teacherSubjects, ParentService parentService, AccessGuard guard,
                               NotificationPublisher notifier, AuditService audit, EntityManager em) {
        this.repo = repo;
        this.users = users;
        this.students = students;
        this.teacherSubjects = teacherSubjects;
        this.parentService = parentService;
        this.guard = guard;
        this.notifier = notifier;
        this.audit = audit;
        this.em = em;
    }

    @Transactional(readOnly = true)
    public Page<AnnouncementResponse> list(Pageable p) {
        AuthUser u = CurrentUser.get();
        String audience = switch (u.role()) {
            case STUDENT -> "STUDENTS";
            case TEACHER -> "TEACHERS";
            case PARENT -> "PARENTS";
            case ADMIN -> "ADMINS";
        };
        List<Long> classIds = new ArrayList<>(List.of(-1L));
        List<Long> sectionIds = new ArrayList<>(List.of(-1L));
        if (u.role() == Role.STUDENT) {
            Student s = guard.loadStudent(u.profileId());
            if (s.getClassId() != null) classIds.add(s.getClassId());
            if (s.getSectionId() != null) sectionIds.add(s.getSectionId());
        } else if (u.role() == Role.PARENT) {
            for (Long childId : guard.childIdsOfCurrentParent()) {
                students.findByIdAndSchoolIdAndDeletedFalse(childId, u.schoolId()).ifPresent(s -> {
                    if (s.getClassId() != null) classIds.add(s.getClassId());
                    if (s.getSectionId() != null) sectionIds.add(s.getSectionId());
                });
            }
        } else if (u.role() == Role.TEACHER) {
            classIds.addAll(teacherSubjects.classIdsOf(u.profileId()));
        }
        return repo.visible(u.schoolId(), u.role() == Role.ADMIN, u.id(), LocalDate.now(), audience, classIds, sectionIds, p).map(AnnouncementService::toDto);
    }

    public Long create(AnnouncementRequest r) {
        AuthUser u = CurrentUser.get();
        validate(r, u);
        Announcement a = new Announcement();
        a.setSchoolId(u.schoolId());
        a.setCreatedBy(u.id());
        apply(a, r);
        a = repo.save(a);
        audit.logChange("CREATE", "Announcement", a.getId(), null, toDto(a));
        if ("PUBLISHED".equals(a.getStatus())) {
            notifier.publish(u.schoolId(), recipients(a), "Announcement", a.getTitle(), NotificationType.ANNOUNCEMENT);
        }
        return a.getId();
    }

    public void update(Long id, AnnouncementRequest r) {
        AuthUser u = CurrentUser.get();
        Announcement a = owned(id, u);
        validate(r, u);
        AnnouncementResponse old = toDto(a);
        apply(a, r);
        audit.logChange("UPDATE", "Announcement", id, old, toDto(a));
    }

    public void delete(Long id) {
        Announcement a = owned(id, CurrentUser.get());
        AnnouncementResponse old = toDto(a);
        repo.delete(a);
        audit.logChange("DELETE", "Announcement", id, old, null);
    }

    private Announcement owned(Long id, AuthUser u) {
        Announcement a = repo.findByIdAndSchoolId(id, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Announcement", id));
        if (u.role() != Role.ADMIN && !a.getCreatedBy().equals(u.id())) throw new AccessDeniedException("Not your announcement");
        return a;
    }

    /** Teachers may only address classes/sections they teach; everything else is admin-only. */
    private void validate(AnnouncementRequest r, AuthUser u) {
        if (!AUDIENCES.contains(r.targetAudience())) throw new BadRequestException("Invalid audience");
        if (r.endDate() != null && r.endDate().isBefore(r.startDate())) throw new BadRequestException("End date is before start date");
        boolean scoped = "CLASS".equals(r.targetAudience()) || "SECTION".equals(r.targetAudience());
        if (scoped && r.classId() == null) throw new BadRequestException("Select a class");
        if ("SECTION".equals(r.targetAudience()) && r.sectionId() == null) throw new BadRequestException("Select a section");
        if (u.role() == Role.TEACHER) {
            if (!scoped) throw new AccessDeniedException("Teachers can only announce to their classes or sections");
            if ("CLASS".equals(r.targetAudience())) {
                if (!teacherSubjects.classIdsOf(u.profileId()).contains(r.classId())) throw new AccessDeniedException("You do not teach this class");
            } else {
                guard.assertCanManageClassSection(r.classId(), r.sectionId());
            }
        }
    }

    private Set<Long> recipients(Announcement a) {
        Long sid = a.getSchoolId();
        return switch (a.getTargetAudience()) {
            case "ALL" -> new HashSet<>(users.findAllIdsBySchool(sid));
            case "STUDENTS" -> new HashSet<>(users.findIdsBySchoolAndRole(sid, Role.STUDENT));
            case "TEACHERS" -> new HashSet<>(users.findIdsBySchoolAndRole(sid, Role.TEACHER));
            case "PARENTS" -> new HashSet<>(users.findIdsBySchoolAndRole(sid, Role.PARENT));
            case "CLASS" -> notifier.userIdsForStudents(em.createQuery(
                    "select s.id from Student s where s.schoolId = :sid and s.classId = :c and s.deleted = false", Long.class)
                    .setParameter("sid", sid).setParameter("c", a.getClassId()).getResultList());
            default -> notifier.userIdsForStudents(em.createQuery(
                    "select s.id from Student s where s.schoolId = :sid and s.sectionId = :c and s.deleted = false", Long.class)
                    .setParameter("sid", sid).setParameter("c", a.getSectionId()).getResultList());
        };
    }

    private void apply(Announcement a, AnnouncementRequest r) {
        a.setTitle(r.title().trim());
        a.setDescription(r.description());
        a.setTargetAudience(r.targetAudience());
        a.setClassId(r.classId());
        a.setSectionId(r.sectionId());
        a.setStartDate(r.startDate());
        a.setEndDate(r.endDate());
        a.setAttachmentUrl(r.attachmentUrl());
        a.setStatus(r.status() == null || r.status().isBlank() ? "PUBLISHED" : r.status());
    }

    static AnnouncementResponse toDto(Announcement a) {
        return new AnnouncementResponse(a.getId(), a.getTitle(), a.getDescription(), a.getTargetAudience(), a.getClassId(), a.getSectionId(),
                a.getStartDate(), a.getEndDate(), a.getAttachmentUrl(), a.getStatus(), a.getCreatedAt());
    }
}
