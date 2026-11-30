package com.schoolmanagement.attendance;

import com.schoolmanagement.attendance.AttendanceDtos.*;
import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.config.AppProperties;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.security.AccessGuard;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.user.Role;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class AttendanceService {

    private static final int MAX_RANGE_DAYS = 366;

    private final AttendanceRepository repo;
    private final AccessGuard guard;
    private final AuditService audit;
    private final NotificationPublisher notifier;
    private final AppProperties props;

    public AttendanceService(AttendanceRepository repo, AccessGuard guard, AuditService audit,
                             NotificationPublisher notifier, AppProperties props) {
        this.repo = repo;
        this.guard = guard;
        this.audit = audit;
        this.notifier = notifier;
        this.props = props;
    }

    @Transactional(readOnly = true)
    public List<AttendanceRow> roster(Long classId, Long sectionId, LocalDate date) {
        guard.assertCanManageClassSection(classId, sectionId);
        return repo.roster(CurrentUser.schoolId(), classId, sectionId, date);
    }

    @Transactional(readOnly = true)
    public RosterPage rosterPage(Long classId, Long sectionId, LocalDate date, String search, Pageable pageable) {
        guard.assertCanManageClassSection(classId, sectionId);
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        Integer rollNumber = null;
        try {
            if (!query.isEmpty()) rollNumber = Integer.valueOf(query);
        } catch (NumberFormatException ignored) {
            // A nonnumeric query searches names only.
        }
        Page<AttendanceRow> page = repo.rosterPage(CurrentUser.schoolId(), classId, sectionId, date,
                query, "%" + query + "%", rollNumber, pageable);
        Map<String, Long> counts = new HashMap<>();
        long total = 0;
        for (Object[] row : repo.rosterCounts(CurrentUser.schoolId(), classId, sectionId, date)) {
            String status = (String) row[0];
            long count = (Long) row[1];
            counts.put(status, count);
            total += count;
        }
        RosterSummary summary = new RosterSummary(total, counts.getOrDefault("PRESENT", 0L),
                counts.getOrDefault("ABSENT", 0L), counts.getOrDefault("LATE", 0L),
                counts.getOrDefault("HALF_DAY", 0L), counts.getOrDefault("LEAVE", 0L),
                counts.getOrDefault(null, 0L));
        return new RosterPage(page.getContent(), page.getNumber(), page.getSize(), page.getTotalElements(),
                page.getTotalPages(), summary);
    }

    /** Upserts a whole class for one date. One row per student per day (DB unique key as a backstop). */
    public Map<String, Object> mark(MarkRequest r) {
        AuthUser u = CurrentUser.get();
        guard.assertCanManageClassSection(r.classId(), r.sectionId());
        LocalDate today = LocalDate.now();
        if (r.date().isAfter(today)) throw new BadRequestException("Cannot mark attendance for a future date");
        if (u.role() == Role.TEACHER && r.date().isBefore(today.minusDays(props.attendance().editWindowDays()))) {
            throw new AccessDeniedException("Teachers can only change attendance of the last "
                    + props.attendance().editWindowDays() + " days. Ask an administrator.");
        }
        if (r.date().getDayOfWeek() == DayOfWeek.SUNDAY) throw new BadRequestException("Sunday is not a school day");

        List<AttendanceRow> rosterRows = repo.roster(u.schoolId(), r.classId(), r.sectionId(), r.date());
        Set<Long> roster = rosterRows.stream()
                .map(AttendanceRow::studentId).collect(Collectors.toSet());
        Map<Long, Attendance> existing = repo.findForClassDate(r.classId(), r.sectionId(), r.date()).stream()
                .collect(Collectors.toMap(Attendance::getStudentId, a -> a));

        if (r.entries().isEmpty() && !r.markAllPresent()) {
            throw new BadRequestException("Select attendance statuses before saving");
        }
        Map<Long, Entry> entries = new LinkedHashMap<>();
        if (r.markAllPresent()) {
            for (AttendanceRow row : rosterRows) {
                entries.put(row.studentId(), new Entry(row.studentId(), AttendanceStatus.PRESENT, row.remarks()));
            }
        }
        Set<Long> seen = new HashSet<>();
        for (Entry entry : r.entries()) {
            if (!roster.contains(entry.studentId())) {
                throw new BadRequestException("Student " + entry.studentId() + " is not in this class/section");
            }
            if (!seen.add(entry.studentId())) {
                throw new BadRequestException("Student " + entry.studentId() + " appears twice");
            }
            entries.put(entry.studentId(), entry);
        }

        int created = 0, updated = 0;
        List<Long> absentStudents = new ArrayList<>();
        List<AttendanceAuditValue> oldValues = new ArrayList<>(), newValues = new ArrayList<>();
        for (Entry e : entries.values()) {
            if (!roster.contains(e.studentId())) {
                throw new BadRequestException("Student " + e.studentId() + " is not in this class/section");
            }
            Attendance a = existing.get(e.studentId());
            boolean isNew = a == null;
            String oldStatus = a == null ? null : a.getStatus();
            String oldRemarks = a == null ? null : a.getRemarks();
            if (isNew) {
                a = new Attendance();
                a.setSchoolId(u.schoolId());
                a.setStudentId(e.studentId());
                a.setClassId(r.classId());
                a.setSectionId(r.sectionId());
                a.setAttendanceDate(r.date());
                created++;
            } else if (!Objects.equals(oldStatus, e.status().name()) || !Objects.equals(oldRemarks, e.remarks())) {
                updated++;
            }
            if (isNew || !Objects.equals(oldStatus, e.status().name()) || !Objects.equals(oldRemarks, e.remarks())) {
                oldValues.add(new AttendanceAuditValue(e.studentId(), oldStatus, oldRemarks));
                newValues.add(new AttendanceAuditValue(e.studentId(), e.status().name(), e.remarks()));
            }
            boolean newlyAbsent = e.status() == AttendanceStatus.ABSENT && (a.getStatus() == null || !"ABSENT".equals(a.getStatus()));
            a.setStatus(e.status().name());
            a.setRemarks(e.remarks());
            a.setMarkedBy(u.id());
            repo.save(a);
            if (newlyAbsent) absentStudents.add(e.studentId());
        }
        if (!oldValues.isEmpty()) {
            audit.logChange("ATTENDANCE_UPDATE", "Attendance", r.classId() + "/" + r.sectionId() + "/" + r.date(),
                    Map.of("date", r.date(), "records", oldValues), Map.of("date", r.date(), "records", newValues));
        }
        // after-commit, async: a failing message provider can never fail attendance saving
        notifier.toParentsOnly(u.schoolId(), absentStudents, "Attendance alert",
                "Your child was marked absent on " + r.date() + ".", NotificationType.ATTENDANCE);
        return Map.of("created", created, "updated", updated);
    }

    @Transactional(readOnly = true)
    public StudentAttendance forStudent(Long studentId, LocalDate from, LocalDate to) {
        Long id = guard.resolveStudentId(studentId);
        guard.loadStudent(id);
        validateRange(from, to);
        List<RecordResponse> records = repo.findForStudent(id, from, to).stream()
                .map(a -> new RecordResponse(a.getAttendanceDate(), a.getStatus(), a.getRemarks())).toList();
        return new StudentAttendance(summary(id, from, to), records);
    }

    @Transactional(readOnly = true)
    public Summary summary(Long studentId, LocalDate from, LocalDate to) {
        Map<String, Long> counts = new HashMap<>();
        for (Object[] row : repo.countByStatus(studentId, from, to)) {
            counts.put((String) row[0], (Long) row[1]);
        }
        long present = counts.getOrDefault("PRESENT", 0L), absent = counts.getOrDefault("ABSENT", 0L);
        long late = counts.getOrDefault("LATE", 0L), half = counts.getOrDefault("HALF_DAY", 0L);
        long leave = counts.getOrDefault("LEAVE", 0L);
        long total = present + absent + late + half + leave;
        long eligibleDays = total - leave;
        double pct = eligibleDays == 0 ? 0 : Math.round((present + late + half * 0.5) * 1000.0 / eligibleDays) / 10.0;
        return new Summary(total, present, absent, late, half, leave, pct);
    }

    private void validateRange(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) throw new BadRequestException("toDate is before fromDate");
        if (from.plusDays(MAX_RANGE_DAYS).isBefore(to)) throw new BadRequestException("Date range too large (max one year)");
    }

    private record AttendanceAuditValue(Long studentId, String status, String remarks) {}
}
