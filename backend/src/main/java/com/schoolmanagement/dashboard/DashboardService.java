package com.schoolmanagement.dashboard;

import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.attendance.AttendanceDtos.Summary;
import com.schoolmanagement.attendance.AttendanceService;
import com.schoolmanagement.examination.ExamRepositories.StudentMarkRepository;
import com.schoolmanagement.examination.ExamService;
import com.schoolmanagement.fees.FeeRepositories.FeeInvoiceRepository;
import com.schoolmanagement.leave.LeaveRepository;
import com.schoolmanagement.notification.NotificationRepository;
import com.schoolmanagement.parent.ParentRepository;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.teacher.TeacherRepository;
import com.schoolmanagement.timetable.TimetableEntry;
import com.schoolmanagement.timetable.TimetableRepository;
import com.schoolmanagement.attendance.AttendanceRepository;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/** One endpoint per role; every number comes from an aggregate query, never from loading lists into memory. */
@Service
@Transactional(readOnly = true)
public class DashboardService {

    private final EntityManager em;
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final ParentRepository parents;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final TimetableRepository timetable;
    private final AttendanceRepository attendance;
    private final AttendanceService attendanceService;
    private final ExamService examService;
    private final StudentMarkRepository marks;
    private final FeeInvoiceRepository invoices;
    private final LeaveRepository leaves;
    private final NotificationRepository notifications;
    private final AccessGuard guard;

    public DashboardService(EntityManager em, StudentRepository students, TeacherRepository teachers, ParentRepository parents,
                            SchoolClassRepository classes, SectionRepository sections, TimetableRepository timetable, AttendanceRepository attendance,
                            AttendanceService attendanceService, ExamService examService, StudentMarkRepository marks,
                            FeeInvoiceRepository invoices, LeaveRepository leaves, NotificationRepository notifications,
                            AccessGuard guard) {
        this.em = em;
        this.students = students;
        this.teachers = teachers;
        this.parents = parents;
        this.classes = classes;
        this.sections = sections;
        this.timetable = timetable;
        this.attendance = attendance;
        this.attendanceService = attendanceService;
        this.examService = examService;
        this.marks = marks;
        this.invoices = invoices;
        this.leaves = leaves;
        this.notifications = notifications;
        this.guard = guard;
    }

    public Map<String, Object> forCurrentUser(Long studentId) {
        AuthUser u = CurrentUser.get();
        return switch (u.role()) {
            case ADMIN -> admin(u);
            case TEACHER -> teacher(u);
            case STUDENT, PARENT -> studentView(u, studentId);
        };
    }

    // ------------------------------------------------------------------ admin
    private Map<String, Object> admin(AuthUser u) {
        Long sid = u.schoolId();
        LocalDate today = LocalDate.now();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("totalStudents", students.countBySchoolIdAndDeletedFalse(sid));
        m.put("totalTeachers", teachers.countBySchoolIdAndDeletedFalse(sid));
        m.put("totalParents", parents.countBySchoolIdAndDeletedFalse(sid));
        m.put("totalClasses", classes.countBySchoolId(sid));

        // attendance today + 7 day trend (single grouped query)
        List<Object[]> rows = em.createQuery("""
                select a.attendanceDate, a.status, count(a) from Attendance a
                where a.schoolId = :sid and a.attendanceDate between :from and :to
                group by a.attendanceDate, a.status order by a.attendanceDate
                """, Object[].class).setParameter("sid", sid).setParameter("from", today.minusDays(6)).setParameter("to", today).getResultList();
        Map<LocalDate, double[]> perDay = new TreeMap<>();
        for (Object[] r : rows) {
            double[] acc = perDay.computeIfAbsent((LocalDate) r[0], k -> new double[2]);
            long n = (Long) r[2];
            if (!"LEAVE".equals(r[1])) acc[1] += n;
            acc[0] += n * weight((String) r[1]);
        }
        List<Map<String, Object>> trend = new ArrayList<>();
        perDay.forEach((d, a) -> trend.add(Map.of("date", d.toString(), "percent", pct(a[0], a[1]))));
        m.put("attendanceTrend", trend);
        double[] t = perDay.get(today);
        m.put("attendanceTodayPercent", t == null || t[1] == 0 ? null : pct(t[0], t[1]));

        Object[] fee = em.createQuery("select coalesce(sum(i.amount), 0), coalesce(sum(i.paidAmount), 0) from FeeInvoice i where i.schoolId = :sid", Object[].class)
                .setParameter("sid", sid).getSingleResult();
        BigDecimal billed = bd(fee[0]), paid = bd(fee[1]);
        m.put("feeCollection", Map.of("billed", billed, "collected", paid, "pending", billed.subtract(paid)));
        m.put("pendingLeaves", leaves.countBySchoolIdAndStatus(sid, "PENDING"));

        m.put("studentDistribution", em.createQuery("""
                select new map(c.name as name, count(s) as students) from Student s join SchoolClass c on c.id = s.classId
                where s.schoolId = :sid and s.deleted = false group by c.id, c.name, c.displayOrder order by c.displayOrder, c.name
                """, Map.class).setParameter("sid", sid).getResultList());

        m.put("upcomingExams", examService.upcoming(null));
        m.put("recentAnnouncements", em.createQuery("""
                select new map(a.id as id, a.title as title, a.startDate as startDate) from Announcement a
                where a.schoolId = :sid and a.status = 'PUBLISHED' order by a.createdAt desc
                """, Map.class).setParameter("sid", sid).setMaxResults(5).getResultList());
        m.put("assignmentCompletion", em.createQuery("""
                select new map(count(sb) as submitted) from AssignmentSubmission sb
                where sb.schoolId = :sid and sb.submittedAt >= :since
                """, Map.class).setParameter("sid", sid).setParameter("since", today.minusDays(30).atStartOfDay()).getSingleResult());
        return m;
    }

    // ------------------------------------------------------------------ teacher
    private Map<String, Object> teacher(AuthUser u) {
        LocalDate today = LocalDate.now();
        String day = today.getDayOfWeek().name();
        List<TimetableEntry> todays = timetable.forTeacherOnDay(u.schoolId(), u.profileId(), day);

        Set<String> seen = new LinkedHashSet<>();
        int pending = 0;
        for (TimetableEntry e : todays) {
            if (seen.add(e.classId() + "/" + e.sectionId()) && attendance.countForClassDate(e.classId(), e.sectionId(), today) == 0) {
                pending++;
            }
        }
        long toGrade = em.createQuery("""
                select count(sb) from AssignmentSubmission sb join Assignment a on a.id = sb.assignmentId
                where a.teacherId = :tid and sb.status in ('SUBMITTED', 'LATE')
                """, Long.class).setParameter("tid", u.profileId()).getSingleResult();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("todaysClasses", todays.size());
        m.put("todaysTimetable", todays);
        m.put("attendancePending", pending);
        m.put("assignmentsToGrade", toGrade);
        m.put("upcomingExams", examService.upcoming(null));
        m.put("pendingLeaves", leaves.forClassTeacher(u.schoolId(), u.profileId(), "PENDING", PageRequest.of(0, 1)).getTotalElements());
        m.put("unreadNotifications", notifications.countByUserIdAndReadStatusFalse(u.id()));
        return m;
    }

    // ------------------------------------------------------------------ student / parent
    private Map<String, Object> studentView(AuthUser u, Long requestedStudentId) {
        Student s = guard.loadStudent(guard.resolveStudentId(requestedStudentId));
        LocalDate today = LocalDate.now();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("studentId", s.getId());
        m.put("studentName", s.fullName());
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", s.getId());
        profile.put("name", s.fullName());
        profile.put("firstName", s.getFirstName());
        profile.put("lastName", s.getLastName());
        profile.put("admissionNumber", s.getAdmissionNumber());
        profile.put("hasPhoto", s.getProfilePhoto() != null);
        profile.put("className", s.getClassId() == null ? null
                : classes.findByIdAndSchoolId(s.getClassId(), s.getSchoolId()).map(c -> c.getName()).orElse(null));
        profile.put("sectionName", s.getSectionId() == null ? null
                : sections.findByIdAndSchoolId(s.getSectionId(), s.getSchoolId()).map(section -> section.getName()).orElse(null));
        m.put("studentProfile", profile);

        Summary month = attendanceService.summary(s.getId(), today.withDayOfMonth(1), today);
        m.put("attendancePercent", month.total() == month.leave() ? null : month.percentage());
        m.put("attendanceThisMonth", month);

        m.put("todaysTimetable", s.getClassId() == null || s.getSectionId() == null ? List.of()
                : timetable.forClassSectionOnDay(s.getSchoolId(), s.getClassId(), s.getSectionId(), today.getDayOfWeek().name()));

        m.put("pendingAssignments", em.createQuery("""
                select new map(a.id as id, a.title as title, a.dueDate as dueDate, sub.subjectName as subject)
                from Assignment a join com.schoolmanagement.academic.Subject sub on sub.id = a.subjectId
                where a.schoolId = :sid and a.classId = :c and a.sectionId = :sec and a.dueDate >= :today
                  and not exists (select 1 from AssignmentSubmission sb where sb.assignmentId = a.id and sb.studentId = :stu)
                order by a.dueDate
                """, Map.class).setParameter("sid", s.getSchoolId()).setParameter("c", s.getClassId() == null ? -1L : s.getClassId())
                .setParameter("sec", s.getSectionId() == null ? -1L : s.getSectionId()).setParameter("today", today)
                .setParameter("stu", s.getId()).setMaxResults(5).getResultList());

        m.put("upcomingExams", examService.upcoming(s.getId()));
        m.put("recentMarks", marks.forStudent(s.getId(), null, true, PageRequest.of(0, 5)));

        Object[] fee = invoices.totalsForStudent(s.getId()).get(0);
        BigDecimal total = bd(fee[0]), paid = bd(fee[1]);
        m.put("pendingFees", total.subtract(paid));

        m.put("upcomingEvents", em.createQuery("""
                select new map(e.id as id, e.title as title, e.eventDate as eventDate, e.location as location) from SchoolEvent e
                where e.schoolId = :sid and e.eventDate >= :today and e.targetAudience in ('ALL', 'STUDENTS', 'PARENTS') order by e.eventDate
                """, Map.class).setParameter("sid", s.getSchoolId()).setParameter("today", today).setMaxResults(5).getResultList());
        m.put("unreadNotifications", notifications.countByUserIdAndReadStatusFalse(u.id()));
        return m;
    }

    private static BigDecimal bd(Object o) {
        return o == null ? BigDecimal.ZERO : new BigDecimal(o.toString());
    }

    private static double weight(String status) {
        return switch (status) { case "PRESENT", "LATE" -> 1.0; case "HALF_DAY" -> 0.5; default -> 0.0; };
    }

    private static double pct(double attended, double total) {
        return total == 0 ? 0 : Math.round(attended * 1000.0 / total) / 10.0;
    }
}
