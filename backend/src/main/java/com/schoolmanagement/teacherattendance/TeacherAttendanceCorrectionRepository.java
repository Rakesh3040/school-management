package com.schoolmanagement.teacherattendance;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface TeacherAttendanceCorrectionRepository extends JpaRepository<TeacherAttendanceCorrection, Long> {
    Page<TeacherAttendanceCorrection> findBySchoolIdAndTeacherIdOrderByCreatedAtDesc(
            Long schoolId, Long teacherId, Pageable pageable);

    Page<TeacherAttendanceCorrection> findBySchoolIdAndStatusOrderByCreatedAtDesc(
            Long schoolId, CorrectionStatus status, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TeacherAttendanceCorrection> findByIdAndSchoolId(Long id, Long schoolId);
    long countBySchoolIdAndStatus(Long schoolId, CorrectionStatus status);

    boolean existsBySchoolIdAndTeacherIdAndAttendanceDateAndRequestTypeAndStatus(
            Long schoolId, Long teacherId, java.time.LocalDate date, CorrectionType type, CorrectionStatus status);
}
