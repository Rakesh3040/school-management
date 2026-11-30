package com.schoolmanagement.timetable;

import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.academic.AcademicService;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.user.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

@Service
@Transactional
public class TimetableService {

    public record TimetableRequest(@NotNull Long classId, @NotNull Long sectionId, @NotNull Long subjectId,
                                   @NotNull Long teacherId, @NotBlank String dayOfWeek, @NotNull LocalTime startTime,
                                   @NotNull LocalTime endTime, String roomNumber) {}

    private final TimetableRepository repo;
    private final SectionRepository sections;
    private final AcademicService academic;
    private final AccessGuard guard;
    private final AuditService audit;

    public TimetableService(TimetableRepository repo, SectionRepository sections, AcademicService academic,
                            AccessGuard guard, AuditService audit) {
        this.repo = repo;
        this.sections = sections;
        this.academic = academic;
        this.guard = guard;
        this.audit = audit;
    }

    /** Student: own class timetable. Parent: the named child. Teacher/admin: pass class + section. */
    @Transactional(readOnly = true)
    public List<TimetableEntry> forStudent(Long studentId) {
        Student s = guard.loadStudent(guard.resolveStudentId(studentId));
        if (s.getClassId() == null || s.getSectionId() == null) return List.of();
        return repo.forClassSection(s.getSchoolId(), s.getClassId(), s.getSectionId());
    }

    @Transactional(readOnly = true)
    public List<TimetableEntry> forClass(Long classId, Long sectionId) {
        AuthUser u = CurrentUser.get();
        if (u.role() == Role.STUDENT || u.role() == Role.PARENT) throw new AccessDeniedException("Use the student timetable");
        guard.assertCanManageClassSection(classId, sectionId);
        return repo.forClassSection(u.schoolId(), classId, sectionId);
    }

    @Transactional(readOnly = true)
    public List<TimetableEntry> forTeacher(Long teacherId) {
        AuthUser u = CurrentUser.get();
        Long id = u.role() == Role.TEACHER ? u.profileId() : teacherId;
        if (id == null) throw new BadRequestException("teacherId is required");
        return repo.forTeacher(u.schoolId(), id);
    }

    public TimetableEntry create(TimetableRequest r) {
        Long sid = CurrentUser.schoolId();
        validate(r, null);
        Timetable t = new Timetable();
        t.setSchoolId(sid);
        t.setAcademicYearId(academic.currentYearId(sid));
        apply(t, r);
        t = repo.save(t);
        audit.logChange("CREATE", "Timetable", t.getId(), null, detail(t));
        return detail(t);
    }

    public TimetableEntry update(Long id, TimetableRequest r) {
        Timetable t = repo.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Timetable entry", id));
        validate(r, id);
        TimetableEntry old = detail(t);
        apply(t, r);
        audit.logChange("UPDATE", "Timetable", id, old, detail(t));
        return detail(t);
    }

    public void delete(Long id) {
        Timetable t = repo.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Timetable entry", id));
        TimetableEntry old = detail(t);
        repo.delete(t);
        audit.logChange("DELETE", "Timetable", id, old, null);
    }

    private TimetableEntry detail(Timetable t) {
        return repo.forClassSection(t.getSchoolId(), t.getClassId(), t.getSectionId()).stream()
                .filter(e -> e.id().equals(t.getId())).findFirst().orElseThrow();
    }

    private void validate(TimetableRequest r, Long ignoreId) {
        Long sid = CurrentUser.schoolId();
        try {
            DayOfWeek.valueOf(r.dayOfWeek().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid day of week");
        }
        if (!r.endTime().isAfter(r.startTime())) throw new BadRequestException("End time must be after start time");
        var sec = sections.findByIdAndSchoolId(r.sectionId(), sid).orElseThrow(() -> new BadRequestException("Invalid section"));
        if (!sec.getClassId().equals(r.classId())) throw new BadRequestException("Section does not belong to the class");
        if (repo.countOverlaps(sid, r.dayOfWeek().toUpperCase(), r.startTime(), r.endTime(), r.teacherId(), r.classId(), r.sectionId(), ignoreId) > 0) {
            throw new ConflictException("This slot overlaps with another period for the same teacher or class");
        }
    }

    private void apply(Timetable t, TimetableRequest r) {
        t.setClassId(r.classId());
        t.setSectionId(r.sectionId());
        t.setSubjectId(r.subjectId());
        t.setTeacherId(r.teacherId());
        t.setDayOfWeek(r.dayOfWeek().toUpperCase());
        t.setStartTime(r.startTime());
        t.setEndTime(r.endTime());
        t.setRoomNumber(r.roomNumber());
    }
}
