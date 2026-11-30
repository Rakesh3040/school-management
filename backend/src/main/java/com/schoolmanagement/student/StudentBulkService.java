package com.schoolmanagement.student;

import com.schoolmanagement.academic.AcademicRepositories.AcademicYearRepository;
import com.schoolmanagement.academic.AcademicRepositories.SchoolClassRepository;
import com.schoolmanagement.academic.AcademicRepositories.SectionRepository;
import com.schoolmanagement.academic.AcademicYear;
import com.schoolmanagement.academic.SchoolClass;
import com.schoolmanagement.academic.Section;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.util.CsvParser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.student.StudentDtos.BulkError;
import com.schoolmanagement.student.StudentDtos.BulkResult;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Bulk import of students from CSV: validate everything first (dryRun=true shows the error list),
 * then insert the valid rows with JDBC batches. The browser sends ONE request, not thousands.
 * Login accounts are not created here (bcrypt for thousands of rows is slow) - create them on demand.
 */
@Service
public class StudentBulkService {

    public static final String TEMPLATE = String.join(",", "admissionNumber", "firstName", "lastName", "dateOfBirth",
            "gender", "email", "phone", "admissionDate", "className", "sectionName", "rollNumber", "address", "city",
            "state", "postalCode", "status", "parentCode") + "\n"
            + "ADM5001,Aarav,Sharma,2012-04-15,MALE,aarav@example.com,9876543210,2026-04-01,10,A,1,12 MG Road,Pune,Maharashtra,411001,ACTIVE,\n";

    private static final int MAX_ROWS = 10_000;
    private static final int MAX_ERRORS_RETURNED = 500;
    private static final int CHUNK = 500;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Pattern PHONE = Pattern.compile("^[0-9+\\- ]{7,15}$");
    private static final Set<String> STATUSES = Set.of("ACTIVE", "INACTIVE", "GRADUATED", "TRANSFERRED");
    private static final Set<String> GENDERS = Set.of("MALE", "FEMALE", "OTHER");
    private static final List<String> REQUIRED = List.of("admissionnumber", "firstname", "lastname", "classname");

    private static final String INSERT_STUDENT = """
            insert into students (school_id, student_code, admission_number, first_name, last_name, date_of_birth, gender,
              email, phone, admission_date, class_id, section_id, roll_number, address, city, state, postal_code, status,
              deleted, created_at, updated_at)
            values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,false,?,?)
            """;
    private static final String LINK_PARENT = """
            insert into student_parents (student_id, parent_id, relation)
            select s.id, p.id, 'GUARDIAN' from students s, parents p
            where s.school_id = ? and s.admission_number = ? and p.school_id = ? and p.parent_code = ?
            """;

    private final StudentRepository students;
    private final AcademicYearRepository years;
    private final SchoolClassRepository classes;
    private final SectionRepository sections;
    private final com.schoolmanagement.parent.ParentRepository parents;
    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public StudentBulkService(StudentRepository students, AcademicYearRepository years, SchoolClassRepository classes,
                              SectionRepository sections, com.schoolmanagement.parent.ParentRepository parents,
                              JdbcTemplate jdbc, AuditService audit) {
        this.students = students;
        this.years = years;
        this.classes = classes;
        this.sections = sections;
        this.parents = parents;
        this.jdbc = jdbc;
        this.audit = audit;
    }

    private record Row(int number, Object[] args, String admission, String parentCode) {}

    @Transactional
    public BulkResult importCsv(MultipartFile file, boolean dryRun) {
        Long sid = CurrentUser.schoolId();
        List<String[]> rows = read(file);
        if (rows.size() < 2) {
            throw new BadRequestException("The file has no data rows");
        }
        if (rows.size() - 1 > MAX_ROWS) {
            throw new BadRequestException("Too many rows (max " + MAX_ROWS + " per upload). Split the file.");
        }

        Map<String, Integer> col = new HashMap<>();
        String[] header = rows.get(0);
        for (int i = 0; i < header.length; i++) {
            col.put(header[i].trim().toLowerCase(), i);
        }
        for (String required : REQUIRED) {
            if (!col.containsKey(required)) {
                throw new BadRequestException("Missing required column: " + required);
            }
        }

        // reference data loaded once, not per row
        Long currentYear = years.findFirstBySchoolIdAndCurrentYearTrue(sid).map(AcademicYear::getId).orElse(null);
        Map<String, SchoolClass> classByName = new HashMap<>();
        for (SchoolClass c : classes.findBySchoolIdOrderByDisplayOrderAscNameAsc(sid)) {
            if (currentYear == null || currentYear.equals(c.getAcademicYearId())) {
                classByName.put(c.getName().toLowerCase(), c);
            }
        }
        Map<Long, Map<String, Section>> sectionsByClass = new HashMap<>();
        for (Section sec : sections.findBySchoolIdOrderByClassIdAscNameAsc(sid)) {
            sectionsByClass.computeIfAbsent(sec.getClassId(), k -> new HashMap<>()).put(sec.getName().toLowerCase(), sec);
        }
        Set<String> parentCodes = new HashSet<>();
        Set<String> fileAdmissions = new HashSet<>();

        Set<String> existing = new HashSet<>();
        List<String> allAdm = new ArrayList<>();
        for (int i = 1; i < rows.size(); i++) {
            String a = cell(rows.get(i), col, "admissionnumber");
            if (!a.isEmpty()) allAdm.add(a);
        }
        for (int i = 0; i < allAdm.size(); i += 1000) {
            existing.addAll(students.findExistingAdmissionNumbers(sid, allAdm.subList(i, Math.min(i + 1000, allAdm.size()))));
        }

        List<BulkError> errors = new ArrayList<>();
        List<Row> valid = new ArrayList<>();
        int invalid = 0;

        for (int i = 1; i < rows.size(); i++) {
            String[] r = rows.get(i);
            int line = i + 1;                                   // 1-based, header is line 1
            List<String> problems = new ArrayList<>();

            String adm = cell(r, col, "admissionnumber");
            String first = cell(r, col, "firstname");
            String last = cell(r, col, "lastname");
            String className = cell(r, col, "classname");
            String sectionName = cell(r, col, "sectionname");
            String email = cell(r, col, "email");
            String phone = cell(r, col, "phone");
            String status = cell(r, col, "status").toUpperCase();
            String gender = cell(r, col, "gender").toUpperCase();
            String parentCode = cell(r, col, "parentcode");

            if (adm.isEmpty()) problems.add("Admission Number is required");
            if (first.isEmpty()) problems.add("First name is required");
            if (last.isEmpty()) problems.add("Last name is required");
            if (className.isEmpty()) problems.add("Class is required");

            if (!adm.isEmpty()) {
                if (existing.contains(adm)) problems.add("Admission Number " + adm + " already exists");
                else if (!fileAdmissions.add(adm)) problems.add("Admission Number " + adm + " is repeated in the file");
            }
            if (!email.isEmpty() && !EMAIL.matcher(email).matches()) problems.add("Invalid email");
            if (!phone.isEmpty() && !PHONE.matcher(phone).matches()) problems.add("Invalid mobile number");
            if (!status.isEmpty() && !STATUSES.contains(status)) problems.add("Invalid status \"" + status + "\"");
            if (!gender.isEmpty() && !GENDERS.contains(gender)) problems.add("Invalid gender \"" + gender + "\"");

            LocalDate dob = parseDate(cell(r, col, "dateofbirth"), "Date of birth", problems);
            LocalDate admDate = parseDate(cell(r, col, "admissiondate"), "Admission date", problems);

            Integer roll = null;
            String rollText = cell(r, col, "rollnumber");
            if (!rollText.isEmpty()) {
                try { roll = Integer.valueOf(rollText); } catch (NumberFormatException e) { problems.add("Invalid roll number"); }
            }

            Long classId = null;
            Long sectionId = null;
            if (!className.isEmpty()) {
                SchoolClass c = classByName.get(className.toLowerCase());
                if (c == null) {
                    problems.add("Class \"" + className + "\" does not exist");
                } else {
                    classId = c.getId();
                    if (!sectionName.isEmpty()) {
                        Section sec = sectionsByClass.getOrDefault(c.getId(), Map.of()).get(sectionName.toLowerCase());
                        if (sec == null) problems.add("Section \"" + sectionName + "\" does not exist in class " + className);
                        else sectionId = sec.getId();
                    }
                }
            }
            if (!parentCode.isEmpty() && !parentCodes.contains(parentCode)) {
                if (parents.existsBySchoolIdAndParentCode(sid, parentCode)) parentCodes.add(parentCode);
                else problems.add("Invalid parent reference \"" + parentCode + "\"");
            }

            if (!problems.isEmpty()) {
                invalid++;
                if (errors.size() < MAX_ERRORS_RETURNED) {
                    errors.add(new BulkError(line, String.join("; ", problems)));
                }
                continue;
            }

            Timestamp now = Timestamp.valueOf(LocalDateTime.now());
            valid.add(new Row(line, new Object[]{sid, "STU-" + adm, adm, first, last, dob, gender.isEmpty() ? null : gender,
                    email.isEmpty() ? null : email, phone.isEmpty() ? null : phone, admDate, classId, sectionId, roll,
                    nullIfEmpty(cell(r, col, "address")), nullIfEmpty(cell(r, col, "city")), nullIfEmpty(cell(r, col, "state")),
                    nullIfEmpty(cell(r, col, "postalcode")), status.isEmpty() ? "ACTIVE" : status, now, now}, adm, parentCode));
        }

        int total = rows.size() - 1;
        if (dryRun || valid.isEmpty()) {
            return new BulkResult(total, valid.size(), invalid, 0, invalid, dryRun, errors);
        }

        for (int i = 0; i < valid.size(); i += CHUNK) {
            List<Row> chunk = valid.subList(i, Math.min(i + CHUNK, valid.size()));
            jdbc.batchUpdate(INSERT_STUDENT, chunk.stream().map(Row::args).toList());
            List<Object[]> parentLinks = chunk.stream().filter(x -> !x.parentCode().isEmpty())
                    .map(x -> new Object[]{sid, x.admission(), sid, x.parentCode()}).toList();
            if (!parentLinks.isEmpty()) {
                jdbc.batchUpdate(LINK_PARENT, parentLinks);
            }
        }
        audit.logChange("BULK_IMPORT", "Student", null, null, new BulkImportSnapshot(valid.size(), invalid));
        return new BulkResult(total, valid.size(), invalid, valid.size(), invalid, false, errors);
    }

    private List<String[]> read(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Upload a CSV file");
        }
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        if (!name.endsWith(".csv")) {
            throw new BadRequestException("Only .csv files are supported. In Excel use Save As > CSV UTF-8.");
        }
        try {
            return CsvParser.parse(file.getInputStream());
        } catch (IOException e) {
            throw new BadRequestException("Could not read the file");
        }
    }

    private static String cell(String[] row, Map<String, Integer> col, String name) {
        Integer i = col.get(name);
        return i == null || i >= row.length ? "" : row[i].trim();
    }

    private static String nullIfEmpty(String s) {
        return s == null || s.isEmpty() ? null : s;
    }

    private static LocalDate parseDate(String text, String label, List<String> problems) {
        if (text.isEmpty()) return null;
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException e) {
            problems.add("Invalid " + label.toLowerCase() + " \"" + text + "\" (use yyyy-MM-dd)");
            return null;
        }
    }

    private record BulkImportSnapshot(int created, int rejected) {}
}
