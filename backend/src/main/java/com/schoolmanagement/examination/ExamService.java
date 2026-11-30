package com.schoolmanagement.examination;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.examination.ExamDtos.*;
import com.schoolmanagement.examination.ExamRepositories.*;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.teacher.TeacherSubjectRepository;
import com.schoolmanagement.user.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class ExamService {

    private final ExamRepository exams;
    private final ExamScheduleRepository schedules;
    private final StudentMarkRepository marks;
    private final SchoolClassRepository classes;
    private final StudentRepository students;
    private final TeacherSubjectRepository teacherSubjects;
    private final GradeService grades;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationPublisher notifier;

    public ExamService(ExamRepository exams, ExamScheduleRepository schedules, StudentMarkRepository marks,
                       SchoolClassRepository classes, StudentRepository students, TeacherSubjectRepository teacherSubjects,
                       GradeService grades, AccessGuard guard, AuditService audit, NotificationPublisher notifier) {
        this.exams = exams;
        this.schedules = schedules;
        this.marks = marks;
        this.classes = classes;
        this.students = students;
        this.teacherSubjects = teacherSubjects;
        this.grades = grades;
        this.guard = guard;
        this.audit = audit;
        this.notifier = notifier;
    }

    // ------------------------------------------------------------ exams
    @Transactional(readOnly = true)
    public Page<ExamResponse> list(String search, Pageable p) {
        String s = search == null ? "" : search.trim().toLowerCase();
        return exams.search(CurrentUser.schoolId(), s, "%" + s + "%", p).map(ExamService::toDto);
    }

    public ExamResponse create(ExamRequest r) {
        if (r.endDate().isBefore(r.startDate())) throw new BadRequestException("End date is before start date");
        Exam e = new Exam();
        e.setSchoolId(CurrentUser.schoolId());
        apply(e, r);
        e = exams.save(e);
        audit.logChange("CREATE", "Exam", e.getId(), null, toDto(e));
        return toDto(e);
    }

    public ExamResponse update(Long id, ExamRequest r) {
        Exam e = exams.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Exam", id));
        if (r.endDate().isBefore(r.startDate())) throw new BadRequestException("End date is before start date");
        ExamResponse old = toDto(e);
        apply(e, r);
        audit.logChange("UPDATE", "Exam", id, old, toDto(e));
        return toDto(e);
    }

    public void delete(Long id) {
        Exam e = exams.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Exam", id));
        if (!schedules.find(e.getSchoolId(), id, null).isEmpty()) {
            throw new ConflictException("Remove the exam schedules first");
        }
        ExamResponse old = toDto(e);
        exams.delete(e);
        audit.logChange("DELETE", "Exam", id, old, null);
    }

    // ------------------------------------------------------------ schedules
    @Transactional(readOnly = true)
    public List<ScheduleResponse> schedules(Long examId, Long classId, Long studentId) {
        AuthUser u = CurrentUser.get();
        if (u.role() == Role.STUDENT || u.role() == Role.PARENT) {
            Student s = guard.loadStudent(guard.resolveStudentId(studentId));
            if (s.getClassId() == null) return List.of();
            classId = s.getClassId();
        }
        return schedules.find(u.schoolId(), examId, classId);
    }

    public void addSchedule(Long examId, ScheduleRequest r) {
        AuthUser u = CurrentUser.get();
        Exam e = exams.findByIdAndSchoolId(examId, u.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Exam", examId));
        classes.findByIdAndSchoolId(r.classId(), u.schoolId()).orElseThrow(() -> new BadRequestException("Invalid class"));
        if (u.role() == Role.TEACHER && !teacherSubjects.classIdsOf(u.profileId()).contains(r.classId())) {
            throw new AccessDeniedException("You do not teach this class");
        }
        if (r.passMarks() > r.maxMarks()) throw new BadRequestException("Pass marks cannot exceed maximum marks");
        if (r.examDate().isBefore(e.getStartDate()) || r.examDate().isAfter(e.getEndDate())) {
            throw new BadRequestException("Exam date is outside the exam period");
        }
        if (schedules.existsByExamIdAndClassIdAndSubjectId(examId, r.classId(), r.subjectId())) {
            throw new ConflictException("This subject is already scheduled for the class");
        }
        ExamSchedule es = new ExamSchedule();
        es.setSchoolId(u.schoolId());
        es.setExamId(examId);
        es.setClassId(r.classId());
        es.setSubjectId(r.subjectId());
        es.setExamDate(r.examDate());
        es.setStartTime(r.startTime());
        es.setEndTime(r.endTime());
        es.setMaxMarks(r.maxMarks());
        es.setPassMarks(r.passMarks());
        es = schedules.save(es);
        audit.logChange("CREATE", "ExamSchedule", es.getId(), null, scheduleSnapshot(es));
    }

    public void deleteSchedule(Long scheduleId) {
        ExamSchedule es = schedule(scheduleId);
        ExamScheduleSnapshot old = scheduleSnapshot(es);
        schedules.delete(es);
        audit.logChange("DELETE", "ExamSchedule", scheduleId, old, null);
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> upcoming(Long studentId) {
        AuthUser u = CurrentUser.get();
        boolean all = u.role() == Role.ADMIN;
        List<Long> classIds = new ArrayList<>(List.of(-1L));
        if (u.role() == Role.STUDENT || u.role() == Role.PARENT) {
            Student s = guard.loadStudent(guard.resolveStudentId(studentId));
            if (s.getClassId() != null) classIds.add(s.getClassId());
        } else if (u.role() == Role.TEACHER) {
            classIds.addAll(teacherSubjects.classIdsOf(u.profileId()));
        }
        return schedules.upcoming(u.schoolId(), LocalDate.now(), all, classIds, PageRequest.of(0, 10));
    }

    // ------------------------------------------------------------ marks
    @Transactional(readOnly = true)
    public List<MarkRow> roster(Long scheduleId, Long sectionId) {
        ExamSchedule es = schedule(scheduleId);
        guard.assertCanTeachSubject(es.getClassId(), sectionId, es.getSubjectId());
        return marks.roster(es.getSchoolId(), scheduleId, es.getClassId(), sectionId);
    }

    public Map<String, Object> saveMarks(Long scheduleId, SaveMarksRequest r) {
        AuthUser u = CurrentUser.get();
        ExamSchedule es = schedule(scheduleId);
        guard.assertCanTeachSubject(es.getClassId(), r.sectionId(), es.getSubjectId());

        List<MarkRow> roster = marks.roster(u.schoolId(), scheduleId, es.getClassId(), r.sectionId());
        Set<Long> allowed = roster.stream().map(MarkRow::studentId).collect(Collectors.toSet());
        Map<Long, StudentMark> existing = marks.findForStudents(scheduleId, new ArrayList<>(allowed)).stream()
                .collect(Collectors.toMap(StudentMark::getStudentId, m -> m));
        String status = r.publish() ? "PUBLISHED" : "DRAFT";
        int saved = 0;
        List<Long> publishedFor = new ArrayList<>();

        for (MarkEntry e : r.entries()) {
            if (!allowed.contains(e.studentId())) throw new BadRequestException("Student " + e.studentId() + " is not in this section");
            if (e.marksObtained() == null) continue;
            if (e.marksObtained().signum() < 0 || e.marksObtained().compareTo(BigDecimal.valueOf(es.getMaxMarks())) > 0) {
                throw new BadRequestException("Marks must be between 0 and " + es.getMaxMarks());
            }
            StudentMark m = existing.get(e.studentId());
            boolean isNew = m == null;
            if (m != null && "PUBLISHED".equals(m.getStatus()) && u.role() != Role.ADMIN) {
                throw new AccessDeniedException("Published marks can only be changed by an administrator");
            }
            if (m == null) {
                m = new StudentMark();
                m.setSchoolId(u.schoolId());
                m.setExamScheduleId(scheduleId);
                m.setStudentId(e.studentId());
            }
            StudentMarkSnapshot old = isNew ? null : markSnapshot(m);
            BigDecimal percent = e.marksObtained().multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(es.getMaxMarks()), 2, RoundingMode.HALF_UP);
            m.setMarksObtained(e.marksObtained());
            m.setGrade(grades.gradeFor(u.schoolId(), percent));
            m.setRemarks(e.remarks());
            m.setStatus(status);
            m.setEnteredBy(u.id());
            m = marks.save(m);
            saved++;
            StudentMarkSnapshot updated = markSnapshot(m);
            if (!Objects.equals(old, updated)) {
                audit.logChange(isNew ? "CREATE" : "MARK_UPDATE", "StudentMark", m.getId(), old, updated);
            }
            if (r.publish()) publishedFor.add(e.studentId());
        }
        audit.logChange("ENTER_MARKS", "ExamSchedule", scheduleId, null, new MarksEntrySnapshot(saved, status));
        notifier.toStudentsAndParents(u.schoolId(), publishedFor, "Results published",
                "New exam marks are available.", NotificationType.EXAM);
        return Map.of("saved", saved, "status", status);
    }

    /** Students and parents only ever see PUBLISHED marks. */
    @Transactional(readOnly = true)
    public List<StudentMarkResponse> studentMarks(Long studentId, Long examId) {
        AuthUser u = CurrentUser.get();
        Long id = guard.resolveStudentId(studentId);
        boolean onlyPublished = u.role() == Role.STUDENT || u.role() == Role.PARENT;
        return marks.forStudent(id, examId, onlyPublished, PageRequest.of(0, 200));
    }

    private ExamSchedule schedule(Long id) {
        return schedules.findByIdAndSchoolId(id, CurrentUser.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Exam schedule", id));
    }

    private void apply(Exam e, ExamRequest r) {
        e.setName(r.name().trim());
        e.setAcademicYearId(r.academicYearId());
        e.setStartDate(r.startDate());
        e.setEndDate(r.endDate());
        e.setStatus(r.status() == null || r.status().isBlank() ? "DRAFT" : r.status());
    }

    static ExamResponse toDto(Exam e) {
        return new ExamResponse(e.getId(), e.getName(), e.getAcademicYearId(), e.getStartDate(), e.getEndDate(), e.getStatus());
    }

    private static ExamScheduleSnapshot scheduleSnapshot(ExamSchedule es) {
        return new ExamScheduleSnapshot(es.getExamId(), es.getClassId(), es.getSubjectId(), es.getExamDate(),
                es.getStartTime(), es.getEndTime(), es.getMaxMarks(), es.getPassMarks());
    }

    private static StudentMarkSnapshot markSnapshot(StudentMark mark) {
        return new StudentMarkSnapshot(mark.getExamScheduleId(), mark.getStudentId(), mark.getMarksObtained(),
                mark.getGrade(), mark.getRemarks(), mark.getStatus(), mark.getEnteredBy());
    }

    private record ExamScheduleSnapshot(Long examId, Long classId, Long subjectId, LocalDate examDate,
                                        java.time.LocalTime startTime, java.time.LocalTime endTime,
                                        Integer maxMarks, Integer passMarks) {}
    private record StudentMarkSnapshot(Long examScheduleId, Long studentId, BigDecimal marksObtained, String grade,
                                       String remarks, String status, Long enteredBy) {}
    private record MarksEntrySnapshot(int savedCount, String status) {}
}
