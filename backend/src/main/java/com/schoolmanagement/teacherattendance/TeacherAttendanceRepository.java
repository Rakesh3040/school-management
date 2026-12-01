package com.schoolmanagement.teacherattendance;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface TeacherAttendanceRepository extends JpaRepository<TeacherAttendance, Long> {
    Optional<TeacherAttendance> findBySchoolIdAndTeacherIdAndAttendanceDate(
            Long schoolId, Long teacherId, LocalDate attendanceDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select a from TeacherAttendance a
            where a.schoolId = :schoolId and a.teacherId = :teacherId and a.attendanceDate = :attendanceDate
            """)
    Optional<TeacherAttendance> findForUpdate(@Param("schoolId") Long schoolId,
                                              @Param("teacherId") Long teacherId,
                                              @Param("attendanceDate") LocalDate attendanceDate);

    List<TeacherAttendance> findBySchoolIdAndAttendanceDateAndInAtIsNullAndInReminderSentAtIsNull(
            Long schoolId, LocalDate attendanceDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<TeacherAttendance> findBySchoolIdAndAttendanceDateAndInAtIsNotNullAndOutAtIsNullAndOutReminderSentAtIsNull(
            Long schoolId, LocalDate attendanceDate);

    List<TeacherAttendance> findBySchoolIdAndTeacherIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
            Long schoolId, Long teacherId, LocalDate fromDate, LocalDate toDate);

    List<TeacherAttendance> findBySchoolIdAndAttendanceDateBetweenOrderByAttendanceDateAscTeacherIdAsc(
            Long schoolId, LocalDate fromDate, LocalDate toDate);

    long countBySchoolIdAndAttendanceDateAndStatus(Long schoolId, LocalDate date, TeacherAttendanceStatus status);

    long countBySchoolIdAndAttendanceDateAndInAtIsNotNullAndOutAtIsNull(Long schoolId, LocalDate date);

    @Query("""
            select a from TeacherAttendance a
            join fetch a.teacher t
            where a.schoolId = :schoolId and a.teacherId = :teacherId
              and a.attendanceDate between :fromDate and :toDate
            """)
    Page<TeacherAttendance> findMine(@Param("schoolId") Long schoolId, @Param("teacherId") Long teacherId,
                                     @Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate,
                                     Pageable pageable);

    @Query(value = """
            select a from TeacherAttendance a join fetch a.teacher t
            where a.schoolId = :schoolId
              and a.attendanceDate between :fromDate and :toDate
              and (:teacherId is null or a.teacherId = :teacherId)
              and (:status = '' or a.status = :status)
              and (:search = '' or lower(concat(t.firstName, ' ', t.lastName)) like :like
                   or lower(t.employeeCode) like :like)
            """,
            countQuery = """
            select count(a) from TeacherAttendance a join a.teacher t
            where a.schoolId = :schoolId
              and a.attendanceDate between :fromDate and :toDate
              and (:teacherId is null or a.teacherId = :teacherId)
              and (:status = '' or a.status = :status)
              and (:search = '' or lower(concat(t.firstName, ' ', t.lastName)) like :like
                   or lower(t.employeeCode) like :like)
            """)
    Page<TeacherAttendance> search(@Param("schoolId") Long schoolId, @Param("fromDate") LocalDate fromDate,
                                   @Param("toDate") LocalDate toDate, @Param("teacherId") Long teacherId,
                                   @Param("status") String status, @Param("search") String search,
                                   @Param("like") String like, Pageable pageable);
}
