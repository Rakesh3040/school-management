package com.schoolmanagement.config;

import com.schoolmanagement.academic.*;
import com.schoolmanagement.academic.AcademicRepositories.*;
import com.schoolmanagement.assignment.Assignment;
import com.schoolmanagement.assignment.AssignmentRepositories.AssignmentRepository;
import com.schoolmanagement.examination.ExamRepositories.GradeRepository;
import com.schoolmanagement.examination.ExamDtos.GradeDto;
import com.schoolmanagement.examination.GradeService;
import com.schoolmanagement.parent.Parent;
import com.schoolmanagement.parent.ParentRepository;
import com.schoolmanagement.student.Student;
import com.schoolmanagement.student.StudentParent;
import com.schoolmanagement.student.StudentParentRepository;
import com.schoolmanagement.student.StudentRepository;
import com.schoolmanagement.teacher.Teacher;
import com.schoolmanagement.teacher.TeacherRepository;
import com.schoolmanagement.teacher.TeacherSubject;
import com.schoolmanagement.teacher.TeacherSubjectRepository;
import com.schoolmanagement.tenant.TenantResolver;
import com.schoolmanagement.timetable.Timetable;
import com.schoolmanagement.timetable.TimetableRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.User;
import com.schoolmanagement.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import com.schoolmanagement.tenant.TenantContext;

/**
 * Creates a demo school on an empty database (app.seed.enabled=true).
 * Logins: admin / Admin@123, teachers t001.. / students adm1001.. / parents p1001.. all with Welcome@123.
 * Disable in production with SEED_DEMO_DATA=false.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String[] FIRST = {"Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan", "Krishna", "Ishaan",
            "Ananya", "Diya", "Saanvi", "Aadhya", "Myra", "Anika", "Kiara", "Vamika", "Navya", "Riya"};
    private static final String[] LAST = {"Sharma", "Verma", "Patel", "Reddy", "Iyer", "Nair", "Gupta", "Singh", "Khan", "Das", "Joshi", "Mehta"};
    private static final String[] SUBJECTS = {"Mathematics", "Science", "English", "Social Studies", "Hindi", "Computer Science"};
    private static final int TEACHERS = 12;

    private final AppProperties props;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final PasswordEncoder encoder;
    private final UserRepository users;
    private final AcademicYearRepository years;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final SubjectRepository subjects;
    private final TeacherRepository teachers;
    private final TeacherSubjectRepository mappings;
    private final TimetableRepository timetable;
    private final ParentRepository parents;
    private final StudentRepository students;
    private final StudentParentRepository links;
    private final AssignmentRepository assignments;
    private final GradeService grades;
    private final TenantResolver tenantResolver;

    public DataSeeder(AppProperties props, JdbcTemplate jdbc, TransactionTemplate tx, PasswordEncoder encoder, UserRepository users,
                      AcademicYearRepository years, SchoolClassRepository classes, SectionRepository sections, SubjectRepository subjects,
                      TeacherRepository teachers, TeacherSubjectRepository mappings, TimetableRepository timetable,
                      ParentRepository parents, StudentRepository students, StudentParentRepository links,
                      AssignmentRepository assignments, GradeService grades, TenantResolver tenantResolver) {
        this.props = props; this.jdbc = jdbc; this.tx = tx; this.encoder = encoder; this.users = users; this.years = years;
        this.classes = classes; this.sections = sections; this.subjects = subjects; this.teachers = teachers; this.mappings = mappings;
        this.timetable = timetable; this.parents = parents; this.students = students; this.links = links;
        this.assignments = assignments; this.grades = grades; this.tenantResolver = tenantResolver;
    }

    @Override
    public void run(String... args) {
        if (!props.seed().enabled()) return;
        boolean setTenantContext = TenantContext.get() == null;
        if (setTenantContext) {
            String domain = props.seed().tenantDomain();
            if (domain == null || domain.isBlank()) return;
            TenantContext.set(tenantResolver.resolve(domain));
        }
        try {
            Integer existing = jdbc.queryForObject(
                    "select count(*) from students where admission_number = 'ADM1001'", Integer.class);
            if (existing != null && existing > 0) return;
            log.info("Seeding demo school ({} students) for tenant {}...",
                    props.seed().students(), TenantContext.domainName());
            tx.executeWithoutResult(s -> seed());
            log.info("Demo data ready. Login: admin / Admin@123");
        } finally {
            if (setTenantContext) TenantContext.clear();
        }
    }

    private void seed() {
        Random rnd = new Random(42);
        LocalDateTime now = LocalDateTime.now();
        LocalDate today = LocalDate.now();

        // ---- school + admin
        List<Long> existingSchools = jdbc.queryForList(
                "select id from schools where code in ('LOCAL_DEV', 'DEMO') order by case code when 'LOCAL_DEV' then 0 else 1 end limit 1",
                Long.class);
        Long sid;
        if (existingSchools.isEmpty()) {
            var kh = new GeneratedKeyHolder();
            jdbc.update(con -> {
                PreparedStatement ps = con.prepareStatement("insert into schools (code, name, address, created_at, updated_at) values (?,?,?,?,?)", Statement.RETURN_GENERATED_KEYS);
                ps.setString(1, "DEMO"); ps.setString(2, "Greenfield Public School"); ps.setString(3, "12 Park Avenue, Pune");
                ps.setTimestamp(4, Timestamp.valueOf(now)); ps.setTimestamp(5, Timestamp.valueOf(now));
                return ps;
            }, kh);
            sid = kh.getKey().longValue();
        } else {
            sid = existingSchools.get(0);
        }
        String defaultHash = encoder.encode("Welcome@123");   // one hash for all demo accounts (demo data only)
        User admin = saveUser(sid, "admin", "School Administrator", Role.ADMIN, null, encoder.encode("Admin@123"));

        // ---- academic structure
        AcademicYear ay = new AcademicYear();
        ay.setSchoolId(sid); ay.setName(today.getYear() + "-" + (today.getYear() + 1));
        ay.setStartDate(LocalDate.of(today.getYear(), 4, 1)); ay.setEndDate(LocalDate.of(today.getYear() + 1, 3, 31)); ay.setCurrentYear(true);
        ay = years.save(ay);

        List<Subject> subjectList = new ArrayList<>();
        for (int i = 0; i < SUBJECTS.length; i++) {
            Subject sub = new Subject();
            sub.setSchoolId(sid); sub.setSubjectCode("SUB" + (101 + i)); sub.setSubjectName(SUBJECTS[i]);
            subjectList.add(subjects.save(sub));
        }

        // ---- teachers (12 so that no teacher is double-booked in the generated timetable)
        List<Teacher> teacherList = new ArrayList<>();
        for (int i = 0; i < TEACHERS; i++) {
            Teacher t = new Teacher();
            t.setSchoolId(sid); t.setEmployeeCode(String.format("T%03d", i + 1));
            t.setFirstName(FIRST[(i * 3) % FIRST.length]); t.setLastName(LAST[i % LAST.length]);
            t.setEmail("teacher" + (i + 1) + "@school.test"); t.setPhone("98" + String.format("%08d", 10000000 + i));
            t.setDepartment(SUBJECTS[i % SUBJECTS.length]); t.setDesignation("Teacher"); t.setQualification("M.Ed");
            t.setJoiningDate(today.minusYears(1 + i % 6));
            t = teachers.save(t);
            teacherList.add(t);
            saveUser(sid, t.getEmployeeCode().toLowerCase(), t.getFirstName() + " " + t.getLastName(), Role.TEACHER, t.getId(), defaultHash);
        }

        // ---- classes 6..10, sections A/B
        List<SchoolClass> classList = new ArrayList<>();
        List<Section> sectionList = new ArrayList<>();
        int secIdx = 0;
        for (int c = 6; c <= 10; c++) {
            SchoolClass sc = new SchoolClass();
            sc.setSchoolId(sid); sc.setAcademicYearId(ay.getId()); sc.setName(String.valueOf(c)); sc.setDisplayOrder(c);
            sc = classes.save(sc);
            classList.add(sc);
            for (String name : new String[]{"A", "B"}) {
                Section sec = new Section();
                sec.setSchoolId(sid); sec.setClassId(sc.getId()); sec.setName(name);
                sec.setClassTeacherId(teacherList.get(secIdx % TEACHERS).getId());
                sectionList.add(sections.save(sec));
                secIdx++;
            }
        }

        // ---- teacher mappings + timetable
        Map<String, Teacher> teacherFor = new HashMap<>();   // sectionId/subjectId -> teacher
        for (int si = 0; si < sectionList.size(); si++) {
            Section sec = sectionList.get(si);
            for (int sj = 0; sj < subjectList.size(); sj++) {
                Teacher t = teacherList.get((sj + si) % TEACHERS);
                teacherFor.put(sec.getId() + "/" + subjectList.get(sj).getId(), t);
                TeacherSubject ts = new TeacherSubject();
                ts.setSchoolId(sid); ts.setTeacherId(t.getId()); ts.setSubjectId(subjectList.get(sj).getId());
                ts.setClassId(sec.getClassId()); ts.setSectionId(sec.getId()); ts.setAcademicYearId(ay.getId());
                mappings.save(ts);
            }
            LocalTime[] starts = {LocalTime.of(9, 0), LocalTime.of(10, 0), LocalTime.of(11, 15), LocalTime.of(12, 15), LocalTime.of(14, 0), LocalTime.of(15, 0)};
            for (DayOfWeek d : new DayOfWeek[]{DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY}) {
                for (int p = 0; p < starts.length; p++) {
                    int sj = (p + d.getValue()) % subjectList.size();
                    Timetable tt = new Timetable();
                    tt.setSchoolId(sid); tt.setAcademicYearId(ay.getId()); tt.setClassId(sec.getClassId()); tt.setSectionId(sec.getId());
                    tt.setSubjectId(subjectList.get(sj).getId()); tt.setTeacherId(teacherFor.get(sec.getId() + "/" + subjectList.get(sj).getId()).getId());
                    tt.setDayOfWeek(d.name()); tt.setStartTime(starts[p]); tt.setEndTime(starts[p].plusMinutes(50)); tt.setRoomNumber("R" + (101 + si));
                    timetable.save(tt);
                }
            }
        }

        // ---- parents + students
        int n = props.seed().students();
        List<Student> studentList = new ArrayList<>();
        Parent lastParent = null;
        for (int i = 0; i < n; i++) {
            Section sec = sectionList.get(i % sectionList.size());
            boolean sibling = i % 10 == 9 && lastParent != null;
            Parent parent = lastParent;
            if (!sibling) {
                parent = new Parent();
                parent.setSchoolId(sid); parent.setParentCode("P" + (1001 + i));
                parent.setFirstName(FIRST[rnd.nextInt(FIRST.length)]); parent.setLastName(LAST[rnd.nextInt(LAST.length)]);
                parent.setEmail("parent" + (1001 + i) + "@mail.test"); parent.setPhone("97" + String.format("%08d", 20000000 + i));
                parent.setOccupation("Engineer");
                parent = parents.save(parent);
                saveUser(sid, parent.getParentCode().toLowerCase(), parent.getFirstName() + " " + parent.getLastName(), Role.PARENT, parent.getId(), defaultHash);
            }
            lastParent = parent;

            Student st = new Student();
            st.setSchoolId(sid); st.setAdmissionNumber("ADM" + (1001 + i)); st.setStudentCode("STU-ADM" + (1001 + i));
            st.setFirstName(FIRST[(i * 7) % FIRST.length]); st.setLastName(parent.getLastName());
            st.setGender(i % 2 == 0 ? "MALE" : "FEMALE"); st.setDateOfBirth(today.minusYears(8 + sec.getClassId() % 5 + 6).minusDays(i % 300));
            st.setPhone("96" + String.format("%08d", 30000000 + i)); st.setAdmissionDate(today.minusYears(1));
            st.setClassId(sec.getClassId()); st.setSectionId(sec.getId()); st.setRollNumber(i / sectionList.size() + 1);
            st.setCity("Pune"); st.setState("Maharashtra"); st.setPostalCode("411001");
            st = students.save(st);
            studentList.add(st);
            saveUser(sid, st.getAdmissionNumber().toLowerCase(), st.fullName(), Role.STUDENT, st.getId(), defaultHash);
            links.save(new StudentParent(st.getId(), parent.getId(), i % 2 == 0 ? "FATHER" : "MOTHER"));
        }

        // ---- grades
        Object[][] g = {{"A+", 90, 100}, {"A", 80, 89}, {"B+", 70, 79}, {"B", 60, 69}, {"C", 50, 59}, {"D", 35, 49}, {"F", 0, 34}};
        List<GradeDto> gradeDtos = new ArrayList<>();
        for (Object[] r : g) gradeDtos.add(new GradeDto((String) r[0], BigDecimal.valueOf((int) r[1]), BigDecimal.valueOf((int) r[2])));
        grades.replace(sid, gradeDtos);

        // ---- attendance for the last 20 school days (JDBC batch)
        List<Object[]> att = new ArrayList<>();
        Timestamp ts = Timestamp.valueOf(now);
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = today; days.size() < 20; d = d.minusDays(1)) if (d.getDayOfWeek() != DayOfWeek.SUNDAY) days.add(d);
        for (Student st : studentList) {
            for (LocalDate d : days) {
                int r = rnd.nextInt(100);
                String status = r < 90 ? "PRESENT" : r < 95 ? "ABSENT" : r < 98 ? "LATE" : "HALF_DAY";
                att.add(new Object[]{sid, st.getId(), st.getClassId(), st.getSectionId(), d, status, admin.getId(), ts, ts});
            }
        }
        batch("insert into attendance (school_id, student_id, class_id, section_id, attendance_date, status, marked_by, created_at, updated_at) values (?,?,?,?,?,?,?,?,?)", att);

        // ---- exams: five completed and five upcoming
        List<Object[]> markRows = new ArrayList<>();
        for (int examIndex = 0; examIndex < 10; examIndex++) {
            boolean completed = examIndex < 5;
            LocalDate examStart = completed
                    ? today.minusDays(40 + (examIndex * 30L))
                    : today.plusDays(10 + ((examIndex - 5) * 30L));
            String examName = completed
                    ? "Unit Test " + (examIndex + 1)
                    : "Term Examination " + (examIndex - 4);
            Long examId = exam(sid, ay.getId(), examName, examStart, examStart.plusDays(5));
            for (SchoolClass sc : classList) {
                for (int sj = 0; sj < subjectList.size(); sj++) {
                    Long scheduleId = schedule(sid, examId, sc.getId(), subjectList.get(sj).getId(),
                            examStart.plusDays(sj), 100, 35);
                    if (!completed) continue;
                    for (Student st : studentList) {
                        if (!st.getClassId().equals(sc.getId())) continue;
                        int marks = 20 + rnd.nextInt(31);
                        String grade = grades.gradeFor(sid, BigDecimal.valueOf(marks * 2));
                        markRows.add(new Object[]{sid, scheduleId, st.getId(), BigDecimal.valueOf(marks), grade, "PUBLISHED", admin.getId(), ts, ts});
                    }
                }
            }
        }
        batch("insert into student_marks (school_id, exam_schedule_id, student_id, marks_obtained, grade, status, entered_by, created_at, updated_at) values (?,?,?,?,?,?,?,?,?)", markRows);

        // ---- assignments (+ some submissions)
        for (Section sec : sectionList) {
            for (int k = 0; k < 2; k++) {
                Subject sub = subjectList.get(k);
                Assignment a = new Assignment();
                a.setSchoolId(sid); a.setTitle(sub.getSubjectName() + " worksheet " + (k + 1)); a.setDescription("Complete the worksheet and submit.");
                a.setSubjectId(sub.getId()); a.setClassId(sec.getClassId()); a.setSectionId(sec.getId());
                a.setTeacherId(teacherFor.get(sec.getId() + "/" + sub.getId()).getId());
                a.setAssignedDate(today.minusDays(3)); a.setDueDate(today.plusDays(4 + k * 3)); a.setMaxMarks(20);
                a = assignments.save(a);
                List<Object[]> subs = new ArrayList<>();
                for (Student st : studentList) {
                    if (st.getSectionId().equals(sec.getId()) && rnd.nextInt(100) < 40) {
                        subs.add(new Object[]{sid, a.getId(), st.getId(), ts, "SUBMITTED", ts, ts});
                    }
                }
                batch("insert into assignment_submissions (school_id, assignment_id, student_id, submitted_at, status, created_at, updated_at) values (?,?,?,?,?,?,?)", subs);
            }
        }

        // ---- fees: two structures per class, invoices for everyone, about half paid in full / a quarter partly
        for (SchoolClass sc : classList) {
            for (int term = 1; term <= 2; term++) {
                jdbc.update("insert into fee_structures (school_id, academic_year_id, class_id, name, amount, due_date, created_at, updated_at) values (?,?,?,?,?,?,?,?)",
                        sid, ay.getId(), sc.getId(), "Tuition fee - Term " + term,
                        BigDecimal.valueOf(5000 + Integer.parseInt(sc.getName()) * 250 + (term - 1) * 1500),
                        today.plusDays(15 + (term - 1) * 90), ts, ts);
            }
        }
        jdbc.update("""
                insert into fee_invoices (school_id, invoice_number, student_id, fee_structure_id, description, amount, paid_amount, due_date, status, created_at, updated_at)
                select ?, concat('INV-', f.id, '-', s.id), s.id, f.id, f.name, f.amount, 0, f.due_date, 'PENDING', ?, ?
                from students s join fee_structures f on f.class_id = s.class_id where s.school_id = ?
                """, sid, ts, ts, sid);
        jdbc.update("update fee_invoices set paid_amount = amount, status = 'PAID' where school_id = ? and mod(student_id, 2) = 0", sid);
        jdbc.update("update fee_invoices set paid_amount = round(amount / 2, 2), status = 'PARTIAL' where school_id = ? and mod(student_id, 4) = 1", sid);
        jdbc.update("""
                insert into fee_payments (school_id, invoice_id, receipt_number, amount, payment_mode, paid_on, received_by, created_at, updated_at)
                select school_id, id, concat('RCT-', id, '-1'), paid_amount, 'CASH', ?, ?, ?, ? from fee_invoices where school_id = ? and paid_amount > 0
                """, ts, admin.getId(), ts, ts, sid);

        // ---- announcements + events
        jdbc.update("insert into announcements (school_id, title, description, target_audience, start_date, status, created_by, created_at, updated_at) values (?,?,?,?,?,?,?,?,?)",
                sid, "Welcome to the new academic year", "Classes begin as per the timetable. Please check your dashboard daily.", "ALL", today.minusDays(5), "PUBLISHED", admin.getId(), ts, ts);
        jdbc.update("insert into announcements (school_id, title, description, target_audience, start_date, end_date, status, created_by, created_at, updated_at) values (?,?,?,?,?,?,?,?,?,?)",
                sid, "Parent-teacher meeting", "PTM is scheduled for Saturday morning.", "PARENTS", today.minusDays(1), today.plusDays(10), "PUBLISHED", admin.getId(), ts, ts);
        String ev = "insert into events (school_id, title, description, event_date, start_time, end_time, location, target_audience, status, created_at, updated_at) values (?,?,?,?,?,?,?,?,?,?,?)";
        jdbc.update(ev, sid, "Sports Day", "Annual inter-house sports.", today.plusDays(12), "09:00:00", "15:00:00", "Main Ground", "ALL", "SCHEDULED", ts, ts);
        jdbc.update(ev, sid, "Science Exhibition", "Student projects on display.", today.plusDays(25), "10:00:00", "13:00:00", "Auditorium", "ALL", "SCHEDULED", ts, ts);
        jdbc.update(ev, sid, "Parent Teacher Meeting", "Meet your child's teachers.", today.plusDays(6), "09:30:00", "12:30:00", "Classrooms", "PARENTS", "SCHEDULED", ts, ts);
    }

    private Long exam(Long sid, Long yearId, String name, LocalDate from, LocalDate to) {
        Timestamp ts = Timestamp.valueOf(LocalDateTime.now());
        var kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement("insert into exams (school_id, academic_year_id, name, start_date, end_date, status, created_at, updated_at) values (?,?,?,?,?,?,?,?)", Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, sid); ps.setLong(2, yearId); ps.setString(3, name); ps.setObject(4, from); ps.setObject(5, to);
            ps.setString(6, "PUBLISHED"); ps.setTimestamp(7, ts); ps.setTimestamp(8, ts);
            return ps;
        }, kh);
        return kh.getKey().longValue();
    }

    private Long schedule(Long sid, Long examId, Long classId, Long subjectId, LocalDate date, int max, int pass) {
        Timestamp ts = Timestamp.valueOf(LocalDateTime.now());
        var kh = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement("insert into exam_schedules (school_id, exam_id, class_id, subject_id, exam_date, start_time, end_time, max_marks, pass_marks, created_at, updated_at) values (?,?,?,?,?,?,?,?,?,?,?)", Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, sid); ps.setLong(2, examId); ps.setLong(3, classId); ps.setLong(4, subjectId); ps.setObject(5, date);
            ps.setObject(6, LocalTime.of(9, 30)); ps.setObject(7, LocalTime.of(11, 30)); ps.setInt(8, max); ps.setInt(9, pass);
            ps.setTimestamp(10, ts); ps.setTimestamp(11, ts);
            return ps;
        }, kh);
        return kh.getKey().longValue();
    }

    private void batch(String sql, List<Object[]> rows) {
        for (int i = 0; i < rows.size(); i += 1000) {
            jdbc.batchUpdate(sql, rows.subList(i, Math.min(i + 1000, rows.size())));
        }
    }

    private User saveUser(Long sid, String username, String fullName, Role role, Long profileId, String hash) {
        User u = users.findByUsername(username).orElseGet(User::new);
        u.setSchoolId(sid); u.setUsername(username); u.setFullName(fullName); u.setRole(role); u.setProfileId(profileId); u.setPasswordHash(hash);
        u.setStatus("ACTIVE"); u.setFailedAttempts(0); u.setLockedUntil(null);
        return users.save(u);
    }
}
