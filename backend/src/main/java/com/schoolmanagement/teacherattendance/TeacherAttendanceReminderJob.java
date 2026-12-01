package com.schoolmanagement.teacherattendance;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.schoolmanagement.notification.NotificationPublisher;
import com.schoolmanagement.notification.NotificationType;
import com.schoolmanagement.school.School;
import com.schoolmanagement.school.SchoolRepository;
import com.schoolmanagement.teacher.Teacher;
import com.schoolmanagement.teacher.TeacherRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;

@Component
public class TeacherAttendanceReminderJob {
    private final SchoolRepository schools;
    private final TeacherRepository teachers;
    private final TeacherAttendanceRepository attendance;
    private final UserRepository users;
    private final NotificationPublisher notifications;

    public TeacherAttendanceReminderJob(SchoolRepository schools, TeacherRepository teachers,
                                        TeacherAttendanceRepository attendance, UserRepository users,
                                        NotificationPublisher notifications) {
        this.schools = schools;
        this.teachers = teachers;
        this.attendance = attendance;
        this.users = users;
        this.notifications = notifications;
    }

    @Scheduled(fixedDelayString = "${app.attendance.reminder-check-ms:600000}")
    @Transactional
    public void remindForMissingPunches() {
        for (School school : schools.findAll()) {
            if (school.getShiftStart() == null || school.getShiftEnd() == null) continue;
            ZoneId zone = ZoneId.of(school.getTimezoneId());
            LocalDateTime now = LocalDateTime.now(zone);
            LocalDate today = now.toLocalDate();
            if (now.toLocalTime().isAfter(school.getShiftStart().plusMinutes(school.getShiftGraceMinutes()))) {
                remindMissingIn(school, today, now);
            }
            if (now.toLocalTime().isAfter(school.getShiftEnd())) {
                remindMissingOut(school, today, now);
            }
        }
    }

    private void remindMissingIn(School school, LocalDate today, LocalDateTime now) {
        List<Teacher> activeTeachers = teachers.findActive(school.getId());
        for (Teacher teacher : activeTeachers) {
            TeacherAttendance record = attendance.findForUpdate(school.getId(), teacher.getId(), today)
                    .orElseGet(() -> newAbsentRecord(school.getId(), teacher.getId(), today));
            if (record.getInAt() != null || record.getInReminderSentAt() != null) continue;
            record.setStatus(TeacherAttendanceStatus.ABSENT);
            record.setInReminderSentAt(now);
            attendance.save(record);
            notifyTeacher(school, teacher, "Attendance IN reminder",
                    "Your IN punch has not been recorded for today.");
        }
    }

    private void remindMissingOut(School school, LocalDate today, LocalDateTime now) {
        for (TeacherAttendance record : attendance
                .findBySchoolIdAndAttendanceDateAndInAtIsNotNullAndOutAtIsNullAndOutReminderSentAtIsNull(
                        school.getId(), today)) {
            record.setOutReminderSentAt(now);
            attendance.save(record);
            teachers.findByIdAndSchoolIdAndDeletedFalse(record.getTeacherId(), school.getId())
                    .ifPresent(teacher -> notifyTeacher(school, teacher, "Attendance OUT reminder",
                            "Your OUT punch has not been recorded for today."));
        }
    }

    private TeacherAttendance newAbsentRecord(Long schoolId, Long teacherId, LocalDate today) {
        TeacherAttendance record = new TeacherAttendance();
        record.setSchoolId(schoolId);
        record.setTeacherId(teacherId);
        record.setAttendanceDate(today);
        record.setStatus(TeacherAttendanceStatus.ABSENT);
        return record;
    }

    private void notifyTeacher(School school, Teacher teacher, String title, String message) {
        users.findByRoleAndProfileId(Role.TEACHER, teacher.getId())
                .filter(user -> user.getSchoolId().equals(school.getId()))
                .ifPresent(user -> notifications.publish(school.getId(), List.of(user.getId()), title,
                        message, NotificationType.ATTENDANCE));
    }
}
