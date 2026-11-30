package com.schoolmanagement.report;

import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.common.web.PageHelper;
import com.schoolmanagement.security.CurrentUser;
import jakarta.persistence.EntityManager;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

/**
 * Dedicated reporting endpoints: the database aggregates, the browser only receives a few rows.
 * For very large exports, move generation to a background job that stores the file in S3.
 */
@RestController
@RequestMapping("/api/v1/reports")
@PreAuthorize("hasRole('ADMIN')")
@Transactional(readOnly = true)
public class ReportController {

    private final EntityManager em;
    private final PageHelper pages;

    public ReportController(EntityManager em, PageHelper pages) {
        this.em = em;
        this.pages = pages;
    }

    @GetMapping("/student-summary")
    public ResponseEntity<?> studentSummary(@RequestParam(defaultValue = "json") String format,
                                            @RequestParam(required = false) Integer page,
                                            @RequestParam(required = false) Integer size) {
        List<Map<String, Object>> rows = em.createQuery("""
                select new map(coalesce(c.name, 'Unassigned') as className, count(s) as students,
                       sum(case when s.status = 'ACTIVE' then 1 else 0 end) as active) 
                from Student s left join SchoolClass c on c.id = s.classId
                where s.schoolId = :sid and s.deleted = false group by c.id, c.name order by c.name
                """, Map.class).setParameter("sid", CurrentUser.schoolId()).getResultList()
                .stream().map(m -> (Map<String, Object>) m).toList();
        return respond("student-summary", rows, format, page, size);
    }

    @GetMapping("/attendance-summary")
    public ResponseEntity<?> attendanceSummary(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
                                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
                                               @RequestParam(defaultValue = "json") String format,
                                               @RequestParam(required = false) Integer page,
                                               @RequestParam(required = false) Integer size) {
        if (toDate.isBefore(fromDate) || fromDate.plusDays(366).isBefore(toDate)) throw new BadRequestException("Invalid date range (max one year)");
        List<Object[]> raw = em.createQuery("""
                select c.name, a.status, count(a) from Attendance a join SchoolClass c on c.id = a.classId
                where a.schoolId = :sid and a.attendanceDate between :from and :to group by c.id, c.name, a.status order by c.name
                """, Object[].class).setParameter("sid", CurrentUser.schoolId()).setParameter("from", fromDate).setParameter("to", toDate).getResultList();
        Map<String, long[]> byClass = new LinkedHashMap<>();       // present, absent, late, half day, leave
        for (Object[] r : raw) {
            long[] a = byClass.computeIfAbsent((String) r[0], k -> new long[5]);
            long n = (Long) r[2];
            switch ((String) r[1]) {
                case "PRESENT" -> a[0] += n;
                case "ABSENT" -> a[1] += n;
                case "LATE" -> a[2] += n;
                case "HALF_DAY" -> a[3] += n;
                case "LEAVE" -> a[4] += n;
            }
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        byClass.forEach((name, a) -> {
            long total = a[0] + a[1] + a[2] + a[3];
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("className", name); row.put("present", a[0]); row.put("absent", a[1]); row.put("late", a[2]); row.put("halfDay", a[3]); row.put("leave", a[4]);
            row.put("attendancePercent", total == 0 ? 0 : Math.round((a[0] + a[2] + a[3] * 0.5) * 1000.0 / total) / 10.0);
            rows.add(row);
        });
        return respond("attendance-summary", rows, format, page, size);
    }

    @GetMapping("/fee-summary")
    public ResponseEntity<?> feeSummary(@RequestParam(defaultValue = "json") String format,
                                        @RequestParam(required = false) Integer page,
                                        @RequestParam(required = false) Integer size) {
        List<Map<String, Object>> rows = em.createQuery("""
                select new map(c.name as className, sum(i.amount) as billed, sum(i.paidAmount) as collected, sum(i.amount - i.paidAmount) as pending)
                from FeeInvoice i join Student s on s.id = i.studentId join SchoolClass c on c.id = s.classId
                where i.schoolId = :sid group by c.id, c.name order by c.name
                """, Map.class).setParameter("sid", CurrentUser.schoolId()).getResultList()
                .stream().map(m -> (Map<String, Object>) m).toList();
        return respond("fee-summary", rows, format, page, size);
    }

    @GetMapping("/exam-result-summary")
    public ResponseEntity<?> examResultSummary(@RequestParam Long examId, @RequestParam(defaultValue = "json") String format,
                                               @RequestParam(required = false) Integer page,
                                               @RequestParam(required = false) Integer size) {
        List<Map<String, Object>> rows = em.createQuery("""
                select new map(c.name as className, count(m) as results,
                       round(avg(m.marksObtained * 100.0 / es.maxMarks), 1) as averagePercent,
                       sum(case when m.marksObtained >= es.passMarks then 1 else 0 end) as passed)
                from StudentMark m join ExamSchedule es on es.id = m.examScheduleId
                join com.schoolmanagement.academic.SchoolClass c on c.id = es.classId
                where es.schoolId = :sid and es.examId = :examId and m.status = 'PUBLISHED' and m.marksObtained is not null
                group by c.id, c.name order by c.name
                """, Map.class).setParameter("sid", CurrentUser.schoolId()).setParameter("examId", examId).getResultList()
                .stream().map(m -> (Map<String, Object>) m).toList();
        return respond("exam-result-summary", rows, format, page, size);
    }

    private ResponseEntity<?> respond(String name, List<Map<String, Object>> rows, String format, Integer page, Integer size) {
        if (!"csv".equalsIgnoreCase(format)) {
            if (page == null && size == null) return ResponseEntity.ok(rows);
            var pageable = pages.of(page == null ? 0 : page, size == null ? 10 : size, null, Map.of(), "id");
            long offset = pageable.getOffset();
            int from = offset >= rows.size() ? rows.size() : (int) offset;
            int to = Math.min(from + pageable.getPageSize(), rows.size());
            return ResponseEntity.ok(PageResponse.from(new PageImpl<>(rows.subList(from, to), pageable, rows.size())));
        }
        StringBuilder sb = new StringBuilder();
        if (!rows.isEmpty()) {
            List<String> cols = new ArrayList<>(rows.get(0).keySet());
            sb.append(String.join(",", cols)).append('\n');
            for (Map<String, Object> r : rows) {
                sb.append(cols.stream().map(c -> csv(r.get(c))).reduce((a, b) -> a + "," + b).orElse("")).append('\n');
            }
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + name + ".csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** Quote values and neutralise spreadsheet formula injection. */
    private static String csv(Object v) {
        String s = v == null ? "" : String.valueOf(v);
        if (!s.isEmpty() && "=+-@".indexOf(s.charAt(0)) >= 0 && !s.matches("-?[0-9.]+")) s = "'" + s;
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
