package com.schoolmanagement.teacherattendance;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.exception.BadRequestException;
import com.schoolmanagement.common.exception.ConflictException;
import com.schoolmanagement.common.exception.ResourceNotFoundException;
import com.schoolmanagement.common.response.PageResponse;
import com.schoolmanagement.file.FileStorage;
import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.school.School;
import com.schoolmanagement.school.SchoolRepository;
import com.schoolmanagement.security.AuthUser;
import com.schoolmanagement.security.CurrentUser;
import com.schoolmanagement.teacher.Teacher;
import com.schoolmanagement.teacher.TeacherRepository;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AdminPunchRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceRecord;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceSettings;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.AttendanceSummary;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionDecision;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionRecord;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.CorrectionRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.LocationRequest;
import com.schoolmanagement.teacherattendance.TeacherAttendanceDtos.MonthlySummary;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;

@Service
@Transactional
public class TeacherAttendanceService {
    private static final int MAX_RANGE_DAYS = 366;
    private static final double EARTH_RADIUS_METERS = 6_371_000;

    private final TeacherAttendanceRepository attendance;
    private final TeacherAttendanceCorrectionRepository corrections;
    private final TeacherRepository teachers;
    private final SchoolRepository schools;
    private final AuditService audit;
    private final FileStorage files;
    private final NotificationPublisher notifications;
    private final UserRepository users;
    private final String googleMapsApiKey;

    public TeacherAttendanceService(TeacherAttendanceRepository attendance,
                                    TeacherAttendanceCorrectionRepository corrections,
                                    TeacherRepository teachers, SchoolRepository schools,
                                    AuditService audit, FileStorage files, NotificationPublisher notifications,
                                    UserRepository users,
                                    @Value("${app.maps.google-maps-api-key:}") String googleMapsApiKey) {
        this.attendance = attendance;
        this.corrections = corrections;
        this.teachers = teachers;
        this.schools = schools;
        this.audit = audit;
        this.files = files;
        this.notifications = notifications;
        this.users = users;
        this.googleMapsApiKey = googleMapsApiKey;
    }

    @Transactional(readOnly = true)
    public AttendanceSettings settings() {
        School school = school();
        return new AttendanceSettings(school.getName(), school.getCampusLatitude(), school.getCampusLongitude(),
                school.getGeofenceRadiusMeters(), school.getShiftStart(), school.getShiftEnd(),
                school.getShiftGraceMinutes(), school.getTimezoneId(), today(school), googleMapsApiKey);
    }

    @Transactional(readOnly = true)
    public AttendanceRecord todayForCurrentTeacher() {
        AuthUser user = requireTeacher();
        return attendance.findBySchoolIdAndTeacherIdAndAttendanceDate(
                        user.schoolId(), user.profileId(), today(school()))
                .map(TeacherAttendanceService::toRecord).orElse(null);
    }

    @Transactional(readOnly = true)
    public AttendanceSummary todaySummary() {
        requireAdmin();
        LocalDate today = today(school());
        Long schoolId = CurrentUser.schoolId();
        return new AttendanceSummary(
                attendance.countBySchoolIdAndAttendanceDateAndStatus(schoolId, today, TeacherAttendanceStatus.PRESENT),
                attendance.countBySchoolIdAndAttendanceDateAndStatus(schoolId, today, TeacherAttendanceStatus.LATE),
                attendance.countBySchoolIdAndAttendanceDateAndStatus(schoolId, today, TeacherAttendanceStatus.ABSENT),
                attendance.countBySchoolIdAndAttendanceDateAndInAtIsNotNullAndOutAtIsNull(schoolId, today),
                corrections.countBySchoolIdAndStatus(schoolId, CorrectionStatus.PENDING));
    }

    @Transactional(readOnly = true)
    public MonthlySummary monthlySummary(int year, int month) {
        AuthUser user = requireTeacher();
        LocalDate from = LocalDate.of(year, month, 1);
        LocalDate to = from.withDayOfMonth(from.lengthOfMonth());
        List<TeacherAttendance> records = attendance.findBySchoolIdAndTeacherIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
                user.schoolId(), user.profileId(), from, to);
        long present = 0, late = 0, absent = 0, missingOut = 0, worked = 0;
        for (TeacherAttendance record : records) {
            if (record.getStatus() == TeacherAttendanceStatus.PRESENT) present++;
            if (record.getStatus() == TeacherAttendanceStatus.LATE) late++;
            if (record.getStatus() == TeacherAttendanceStatus.ABSENT) absent++;
            if (record.getInAt() != null && record.getOutAt() == null) missingOut++;
            if (record.getInAt() != null && record.getOutAt() != null) {
                worked += Math.max(0, Duration.between(record.getInAt(), record.getOutAt()).toMinutes());
            }
        }
        return new MonthlySummary(year, month, present, late, absent, missingOut, worked);
    }

    @Transactional(readOnly = true)
    public java.util.List<AttendanceRecord> report(LocalDate from, LocalDate to) {
        requireAdmin();
        validateRange(from, to);
        return attendance.findBySchoolIdAndAttendanceDateBetweenOrderByAttendanceDateAscTeacherIdAsc(
                        CurrentUser.schoolId(), from, to).stream()
                .map(TeacherAttendanceService::toRecord).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AttendanceRecord> mine(LocalDate from, LocalDate to, Pageable pageable) {
        AuthUser user = requireTeacher();
        validateRange(from, to);
        Page<TeacherAttendance> result = attendance.findMine(user.schoolId(), user.profileId(), from, to, pageable);
        return PageResponse.from(result.map(TeacherAttendanceService::toRecord));
    }

    @Transactional(readOnly = true)
    public PageResponse<AttendanceRecord> search(LocalDate from, LocalDate to, Long teacherId,
                                                  String status, String search, Pageable pageable) {
        requireAdmin();
        validateRange(from, to);
        if (teacherId != null) findTeacher(teacherId);
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        Page<TeacherAttendance> result = attendance.search(CurrentUser.schoolId(), from, to, teacherId,
                status == null ? "" : status, query, "%" + query + "%", pageable);
        return PageResponse.from(result.map(TeacherAttendanceService::toRecord));
    }

    @Transactional(readOnly = true)
    public AttendanceRecord get(Long id) {
        requireAdmin();
        return toRecord(findAttendance(id));
    }

    public AttendanceRecord punchIn(LocationRequest request) {
        AuthUser user = requireTeacher();
        School school = school();
        LocalDateTime at = now(school);
        validateLocation(request.latitude(), request.longitude());
        assertInsideFence(school, request.latitude(), request.longitude(), false, null);
        Teacher teacher = findTeacher(user.profileId());
        TeacherAttendance record = attendance.findForUpdate(user.schoolId(), teacher.getId(), at.toLocalDate())
                .orElseGet(() -> newRecord(user.schoolId(), teacher.getId(), at.toLocalDate(), user.id()));
        if (record.getInAt() != null) throw new ConflictException("Today's IN punch has already been recorded");
        Map<String, Object> old = attendanceSnapshot(record);
        record.setInAt(at);
        record.setInLatitude(request.latitude());
        record.setInLongitude(request.longitude());
        record.setInAccuracyM(request.accuracyMeters());
        record.setStatus(statusFor(school, at.toLocalTime()));
        record.setMarkedBy(user.id());
        TeacherAttendance saved;
        try {
            saved = attendance.saveAndFlush(record);
        } catch (DataIntegrityViolationException exception) {
            throw new ConflictException("Today's IN punch has already been recorded");
        }
        audit.logChange("TEACHER_ATTENDANCE_IN", "TeacherAttendance", saved.getId(), old, attendanceSnapshot(saved));
        notifications.publish(user.schoolId(), List.of(user.id()), "Attendance IN recorded",
                "Your IN punch was recorded at " + at.toLocalTime() + ".", NotificationType.ATTENDANCE);
        return toRecord(saved);
    }

    public AttendanceRecord punchOut(LocationRequest request) {
        AuthUser user = requireTeacher();
        School school = school();
        LocalDateTime at = now(school);
        validateLocation(request.latitude(), request.longitude());
        assertInsideFence(school, request.latitude(), request.longitude(), false, null);
        TeacherAttendance record = attendance.findForUpdate(user.schoolId(), user.profileId(), at.toLocalDate())
                .orElseThrow(() -> new BadRequestException("Record an IN punch before punching OUT"));
        if (record.getInAt() == null) throw new BadRequestException("Record an IN punch before punching OUT");
        if (record.getOutAt() != null) throw new ConflictException("Today's OUT punch has already been recorded");
        if (!at.isAfter(record.getInAt())) throw new BadRequestException("OUT punch must be later than IN punch");
        Map<String, Object> old = attendanceSnapshot(record);
        record.setOutAt(at);
        record.setOutLatitude(request.latitude());
        record.setOutLongitude(request.longitude());
        record.setOutAccuracyM(request.accuracyMeters());
        TeacherAttendance saved = attendance.save(record);
        audit.logChange("TEACHER_ATTENDANCE_OUT", "TeacherAttendance", saved.getId(), old, attendanceSnapshot(saved));
        notifications.publish(user.schoolId(), List.of(user.id()), "Attendance OUT recorded",
                "Your OUT punch was recorded at " + at.toLocalTime() + ".", NotificationType.ATTENDANCE);
        return toRecord(saved);
    }

    public AttendanceRecord adminPunch(AdminPunchRequest request) {
        AuthUser user = requireAdmin();
        School school = school();
        Teacher teacher = findTeacher(request.teacherId());
        LocalDateTime at = LocalDateTime.of(request.attendanceDate(), request.punchTime());
        if (at.isAfter(now(school))) throw new BadRequestException("An administrator cannot record a future punch");
        validateLocation(request.latitude(), request.longitude());
        boolean outside = assertInsideFence(school, request.latitude(), request.longitude(), true, request.reason());
        TeacherAttendance record = attendance.findForUpdate(user.schoolId(), teacher.getId(), request.attendanceDate())
                .orElseGet(() -> newRecord(user.schoolId(), teacher.getId(), request.attendanceDate(), user.id()));
        Map<String, Object> old = attendanceSnapshot(record);
        if (request.punchType() == PunchType.IN) {
            if (record.getInAt() != null) throw new ConflictException("An IN punch is already recorded for this date");
            record.setInAt(at);
            record.setInLatitude(request.latitude());
            record.setInLongitude(request.longitude());
            record.setInAccuracyM(request.accuracyMeters());
            record.setStatus(statusFor(school, at.toLocalTime()));
            if (outside) {
                record.setInOverrideBy(user.id());
                record.setInOverrideReason(request.reason().trim());
            }
        } else {
            if (record.getInAt() == null) throw new BadRequestException("An IN punch must exist before recording OUT");
            if (record.getOutAt() != null) throw new ConflictException("An OUT punch is already recorded for this date");
            if (!at.isAfter(record.getInAt())) throw new BadRequestException("OUT punch must be later than IN punch");
            record.setOutAt(at);
            record.setOutLatitude(request.latitude());
            record.setOutLongitude(request.longitude());
            record.setOutAccuracyM(request.accuracyMeters());
            if (outside) {
                record.setOutOverrideBy(user.id());
                record.setOutOverrideReason(request.reason().trim());
            }
        }
        record.setMarkedBy(user.id());
        TeacherAttendance saved;
        try {
            saved = attendance.saveAndFlush(record);
        } catch (DataIntegrityViolationException exception) {
            throw new ConflictException("A punch is already recorded for this teacher and date");
        }
        audit.logChange("TEACHER_ATTENDANCE_ADMIN_PUNCH", "TeacherAttendance", saved.getId(), old,
                attendanceSnapshot(saved));
        users.findByRoleAndProfileId(Role.TEACHER, teacher.getId())
                .filter(teacherAccount -> teacherAccount.getSchoolId().equals(user.schoolId()))
                .ifPresent(teacherAccount -> notifications.publish(user.schoolId(), List.of(teacherAccount.getId()),
                        "Attendance " + request.punchType().name() + " recorded",
                        "An administrator recorded your " + request.punchType().name() + " punch for "
                                + request.attendanceDate() + " at " + request.punchTime() + ".",
                        NotificationType.ATTENDANCE));
        return toRecord(saved);
    }

    public CorrectionRecord requestCorrection(CorrectionRequest request, MultipartFile attachment) {
        AuthUser user = requireTeacher();
        School school = school();
        LocalDate today = today(school);
        if (request.attendanceDate().isAfter(today)) throw new BadRequestException("Cannot request a correction for a future date");
        if (request.attendanceDate().isBefore(today.minusDays(366))) {
            throw new BadRequestException("Correction date is outside the permitted one-year history");
        }
        boolean hasIn = request.requestedInTime() != null;
        boolean hasOut = request.requestedOutTime() != null;
        if ((request.requestType() == CorrectionType.MISSED_IN && !hasIn)
                || (request.requestType() == CorrectionType.MISSED_OUT && !hasOut)
                || (!hasIn && !hasOut)) {
            throw new BadRequestException("Provide at least the requested IN or OUT time for this correction");
        }
        if (hasIn && hasOut && !request.requestedOutTime().isAfter(request.requestedInTime())) {
            throw new BadRequestException("Requested OUT time must be later than requested IN time");
        }
        if (corrections.existsBySchoolIdAndTeacherIdAndAttendanceDateAndRequestTypeAndStatus(
                user.schoolId(), user.profileId(), request.attendanceDate(), request.requestType(), CorrectionStatus.PENDING)) {
            throw new ConflictException("A correction request of this type is already pending for this date");
        }
        if (attachment != null && attachment.getSize() > 10 * 1024 * 1024) {
            throw new BadRequestException("Attachment must be 10 MB or smaller");
        }
        TeacherAttendanceCorrection correction = new TeacherAttendanceCorrection();
        correction.setSchoolId(user.schoolId());
        correction.setTeacherId(user.profileId());
        correction.setRequestNumber("TAR-" + today.toString().replace("-", "") + "-"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT));
        correction.setPendingKey(user.profileId() + ":" + request.attendanceDate() + ":" + request.requestType());
        correction.setAttendanceDate(request.attendanceDate());
        correction.setRequestType(request.requestType());
        correction.setRequestedInTime(request.requestedInTime());
        correction.setRequestedOutTime(request.requestedOutTime());
        correction.setReason(request.reason().trim());
        if (attachment != null && !attachment.isEmpty()) correction.setAttachmentKey(files.save(attachment).storageKey());
        TeacherAttendanceCorrection saved;
        try {
            saved = corrections.saveAndFlush(correction);
        } catch (DataIntegrityViolationException exception) {
            throw new ConflictException("A correction request of this type is already pending for this date");
        }
        audit.logChange("TEACHER_ATTENDANCE_CORRECTION_REQUEST", "TeacherAttendanceCorrection", saved.getId(),
                null, snapshot(saved));
        notifications.publish(user.schoolId(), users.findIdsBySchoolAndRole(user.schoolId(), Role.ADMIN),
                "Teacher attendance request", user.fullName() + " submitted request " + saved.getRequestNumber() + ".",
                NotificationType.ATTENDANCE);
        return toCorrection(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<CorrectionRecord> myCorrections(Pageable pageable) {
        AuthUser user = requireTeacher();
        Page<TeacherAttendanceCorrection> result = corrections.findBySchoolIdAndTeacherIdOrderByCreatedAtDesc(
                user.schoolId(), user.profileId(), pageable);
        return PageResponse.from(result.map(TeacherAttendanceService::toCorrection));
    }

    @Transactional(readOnly = true)
    public PageResponse<CorrectionRecord> correctionQueue(CorrectionStatus status, Pageable pageable) {
        requireAdmin();
        Page<TeacherAttendanceCorrection> result = corrections.findBySchoolIdAndStatusOrderByCreatedAtDesc(
                CurrentUser.schoolId(), status, pageable);
        return PageResponse.from(result.map(TeacherAttendanceService::toCorrection));
    }

    public CorrectionRecord decideCorrection(Long id, CorrectionDecision decision) {
        AuthUser user = requireAdmin();
        TeacherAttendanceCorrection correction = corrections.findByIdAndSchoolId(id, user.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher attendance correction", id));
        if (correction.getStatus() != CorrectionStatus.PENDING) {
            throw new ConflictException("This correction request has already been reviewed");
        }
        if (decision.status() == CorrectionStatus.PENDING) {
            throw new BadRequestException("Decision must be APPROVED or REJECTED");
        }
        CorrectionSnapshot old = snapshot(correction);
        correction.setStatus(decision.status());
        correction.setPendingKey(null);
        correction.setReviewedBy(user.id());
        correction.setReviewedAt(now(school()));
        correction.setReviewNote(decision.reviewNote());
        if (decision.status() == CorrectionStatus.APPROVED) applyCorrection(correction, user.id());
        TeacherAttendanceCorrection saved = corrections.save(correction);
        audit.logChange("TEACHER_ATTENDANCE_CORRECTION_REVIEW", "TeacherAttendanceCorrection", id,
                old, snapshot(saved));
        users.findByRoleAndProfileId(Role.TEACHER, saved.getTeacherId())
                .filter(teacherAccount -> teacherAccount.getSchoolId().equals(user.schoolId()))
                .ifPresent(teacherAccount -> notifications.publish(user.schoolId(), List.of(teacherAccount.getId()),
                        "Attendance request " + decision.status().name().toLowerCase(Locale.ROOT),
                        "Your request " + saved.getRequestNumber() + " was " + decision.status().name().toLowerCase(Locale.ROOT)
                                + (decision.reviewNote() == null || decision.reviewNote().isBlank() ? "." : ": " + decision.reviewNote()),
                        NotificationType.ATTENDANCE));
        return toCorrection(saved);
    }

    private void applyCorrection(TeacherAttendanceCorrection correction, Long adminId) {
        School school = school();
        Teacher teacher = findTeacher(correction.getTeacherId());
        TeacherAttendance record = attendance.findForUpdate(correction.getSchoolId(), teacher.getId(),
                        correction.getAttendanceDate())
                .orElseGet(() -> newRecord(correction.getSchoolId(), teacher.getId(),
                        correction.getAttendanceDate(), adminId));
        Map<String, Object> old = attendanceSnapshot(record);
        LocalDateTime requestedInAt = correction.getRequestedInTime() == null ? null
                : LocalDateTime.of(correction.getAttendanceDate(), correction.getRequestedInTime());
        LocalDateTime requestedOutAt = correction.getRequestedOutTime() == null ? null
                : LocalDateTime.of(correction.getAttendanceDate(), correction.getRequestedOutTime());
        if ((requestedInAt != null && requestedInAt.isAfter(now(school)))
                || (requestedOutAt != null && requestedOutAt.isAfter(now(school)))) {
            throw new BadRequestException("Cannot approve a correction for a future time");
        }
        LocalDateTime finalIn = requestedInAt == null ? record.getInAt() : requestedInAt;
        LocalDateTime finalOut = requestedOutAt == null ? record.getOutAt() : requestedOutAt;
        if (finalIn != null && finalOut != null && !finalOut.isAfter(finalIn)) {
            throw new BadRequestException("OUT time must be later than IN time");
        }
        if (requestedInAt != null) {
            if (record.getOutAt() != null && !requestedInAt.isBefore(record.getOutAt())) {
                throw new BadRequestException("Corrected IN time must be before the recorded OUT time");
            }
            record.setInAt(requestedInAt);
            record.setStatus(statusFor(school, requestedInAt.toLocalTime()));
        }
        if (requestedOutAt != null && record.getInAt() == null && requestedInAt == null) {
            throw new BadRequestException("An IN punch must be recorded before correcting OUT");
        }
        if (requestedOutAt != null) record.setOutAt(requestedOutAt);
        if (correction.getRequestType() == CorrectionType.INCORRECT_SHIFT && record.getInAt() != null) {
            record.setStatus(statusFor(school, record.getInAt().toLocalTime()));
        }
        record.setMarkedBy(adminId);
        TeacherAttendance saved = attendance.save(record);
        audit.logChange("TEACHER_ATTENDANCE_CORRECTION_APPLIED", "TeacherAttendance", saved.getId(),
                old, attendanceSnapshot(saved));
    }

    private boolean assertInsideFence(School school, BigDecimal latitude, BigDecimal longitude,
                                      boolean adminOverrideAllowed, String reason) {
        if (school.getCampusLatitude() == null || school.getCampusLongitude() == null
                || school.getGeofenceRadiusMeters() == null) {
            throw new ConflictException("Campus geofence is not configured. Ask an administrator to update School profile.");
        }
        double distance = distanceMeters(school.getCampusLatitude().doubleValue(), school.getCampusLongitude().doubleValue(),
                latitude.doubleValue(), longitude.doubleValue());
        if (distance <= school.getGeofenceRadiusMeters()) return false;
        if (adminOverrideAllowed && reason != null && !reason.isBlank()) return true;
        throw new AccessDeniedException("Punch location is outside the school geofence");
    }

    private void validateLocation(BigDecimal latitude, BigDecimal longitude) {
        if (latitude == null || longitude == null
                || latitude.compareTo(BigDecimal.valueOf(-90)) < 0 || latitude.compareTo(BigDecimal.valueOf(90)) > 0
                || longitude.compareTo(BigDecimal.valueOf(-180)) < 0 || longitude.compareTo(BigDecimal.valueOf(180)) > 0) {
            throw new BadRequestException("Valid GPS coordinates are required for an attendance punch");
        }
    }

    private double distanceMeters(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double bounded = Math.max(0, Math.min(1, a));
        return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded));
    }

    private TeacherAttendanceStatus statusFor(School school, LocalTime punchIn) {
        if (school.getShiftStart() == null || school.getShiftEnd() == null) {
            throw new ConflictException("School shift is not configured. Ask an administrator to update School profile.");
        }
        return punchIn.isAfter(school.getShiftStart().plusMinutes(school.getShiftGraceMinutes()))
                ? TeacherAttendanceStatus.LATE : TeacherAttendanceStatus.PRESENT;
    }

    private TeacherAttendance newRecord(Long schoolId, Long teacherId, LocalDate date, Long markedBy) {
        TeacherAttendance record = new TeacherAttendance();
        record.setSchoolId(schoolId);
        record.setTeacherId(teacherId);
        record.setAttendanceDate(date);
        record.setStatus(TeacherAttendanceStatus.PRESENT);
        record.setMarkedBy(markedBy);
        return record;
    }

    private TeacherAttendance findAttendance(Long id) {
        return attendance.findById(id).filter(a -> a.getSchoolId().equals(CurrentUser.schoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Teacher attendance", id));
    }

    private Teacher findTeacher(Long id) {
        return teachers.findByIdAndSchoolIdAndDeletedFalse(id, CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher", id));
    }

    private School school() {
        return schools.findById(CurrentUser.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("School", CurrentUser.schoolId()));
    }

    private AuthUser requireTeacher() {
        AuthUser user = CurrentUser.get();
        if (user.role() != Role.TEACHER || user.profileId() == null) {
            throw new AccessDeniedException("A linked teacher account is required");
        }
        return user;
    }

    private AuthUser requireAdmin() {
        AuthUser user = CurrentUser.get();
        if (user.role() != Role.ADMIN) throw new AccessDeniedException("Administrator access is required");
        return user;
    }

    private LocalDateTime now(School school) {
        return LocalDateTime.now(ZoneId.of(school.getTimezoneId()));
    }

    private LocalDate today(School school) {
        return now(school).toLocalDate();
    }

    private void validateRange(LocalDate from, LocalDate to) {
        if (from == null || to == null) throw new BadRequestException("A date range is required");
        if (to.isBefore(from)) throw new BadRequestException("toDate is before fromDate");
        if (from.plusDays(MAX_RANGE_DAYS).isBefore(to)) {
            throw new BadRequestException("Date range too large (max one year)");
        }
    }

    private static AttendanceRecord toRecord(TeacherAttendance record) {
        Teacher teacher = record.getTeacher();
        long worked = record.getInAt() == null || record.getOutAt() == null ? 0
                : Math.max(0, Duration.between(record.getInAt(), record.getOutAt()).toMinutes());
        return new AttendanceRecord(record.getId(), record.getTeacherId(), teacher.getEmployeeCode(),
                teacher.getFirstName() + " " + teacher.getLastName(), record.getAttendanceDate(),
                record.getInAt(), record.getOutAt(), record.getStatus(),
                record.getInLatitude(), record.getInLongitude(), record.getInAccuracyM(),
                record.getOutLatitude(), record.getOutLongitude(), record.getOutAccuracyM(),
                record.getInOverrideBy() != null, record.getOutOverrideBy() != null,
                record.getInOverrideBy(), record.getOutOverrideBy(),
                record.getInOverrideReason(), record.getOutOverrideReason(), worked);
    }

    private static Map<String, Object> attendanceSnapshot(TeacherAttendance record) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("teacherId", record.getTeacherId());
        snapshot.put("attendanceDate", record.getAttendanceDate());
        snapshot.put("inAt", record.getInAt());
        snapshot.put("outAt", record.getOutAt());
        snapshot.put("status", record.getStatus());
        snapshot.put("inLatitude", record.getInLatitude());
        snapshot.put("inLongitude", record.getInLongitude());
        snapshot.put("outLatitude", record.getOutLatitude());
        snapshot.put("outLongitude", record.getOutLongitude());
        snapshot.put("inOverrideBy", record.getInOverrideBy());
        snapshot.put("outOverrideBy", record.getOutOverrideBy());
        snapshot.put("inOverrideReason", record.getInOverrideReason());
        snapshot.put("outOverrideReason", record.getOutOverrideReason());
        return snapshot;
    }

    private static CorrectionRecord toCorrection(TeacherAttendanceCorrection correction) {
        Teacher teacher = correction.getTeacher();
        return new CorrectionRecord(correction.getId(), correction.getRequestNumber(), correction.getTeacherId(),
                teacher.getEmployeeCode(), teacher.getFirstName() + " " + teacher.getLastName(),
                correction.getAttendanceDate(), correction.getRequestType(), correction.getRequestedInTime(),
                correction.getRequestedOutTime(), correction.getReason(),
                correction.getAttachmentKey() == null ? null : "/api/v1/files/" + correction.getAttachmentKey(),
                correction.getStatus(), correction.getReviewedBy(), correction.getReviewedAt(), correction.getReviewNote());
    }

    private static CorrectionSnapshot snapshot(TeacherAttendanceCorrection correction) {
        return new CorrectionSnapshot(correction.getRequestNumber(), correction.getRequestType(),
                correction.getRequestedInTime(), correction.getRequestedOutTime(), correction.getStatus(),
                correction.getReviewedBy(), correction.getReviewedAt(), correction.getReviewNote());
    }

    private record CorrectionSnapshot(String requestNumber, CorrectionType requestType,
                                      LocalTime requestedInTime, LocalTime requestedOutTime,
                                      CorrectionStatus status, Long reviewedBy, LocalDateTime reviewedAt,
                                      String reviewNote) {}
}
