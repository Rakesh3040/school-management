package com.schoolmanagement.leave;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface LeaveRepository extends JpaRepository<LeaveRequest, Long> {
    Optional<LeaveRequest> findByIdAndSchoolId(Long id, Long schoolId);
    long countBySchoolIdAndStatus(Long schoolId, String status);

    String SELECT = """
            select new com.schoolmanagement.leave.LeaveResponse(l.id, l.userId, u.fullName, cast(u.role as string), l.leaveType, l.fromDate,
                   l.toDate, l.reason, l.attachmentUrl, l.status, l.remarks, l.approvedAt, l.createdAt)
            from LeaveRequest l join com.schoolmanagement.user.User u on u.id = l.userId
            """;

    @Query(value = SELECT + " where l.userId = :userId and (:status = '' or l.status = :status)",
            countQuery = "select count(l) from LeaveRequest l where l.userId = :userId and (:status = '' or l.status = :status)")
    Page<LeaveResponse> forUser(@Param("userId") Long userId, @Param("status") String status, Pageable p);

    /** Admin queue: whole school. */
    @Query(value = SELECT + " where l.schoolId = :sid and (:status = '' or l.status = :status)",
            countQuery = "select count(l) from LeaveRequest l where l.schoolId = :sid and (:status = '' or l.status = :status)")
    Page<LeaveResponse> forSchool(@Param("sid") Long schoolId, @Param("status") String status, Pageable p);

    /** Teacher queue: student leaves of the sections they are class teacher of. */
    @Query(value = SELECT + """
            where l.schoolId = :sid and (:status = '' or l.status = :status) and u.role = 'STUDENT'
              and u.profileId in (select s.id from Student s join Section sec on sec.id = s.sectionId where sec.classTeacherId = :teacherId)
            """,
            countQuery = """
            select count(l) from LeaveRequest l join com.schoolmanagement.user.User u on u.id = l.userId
            where l.schoolId = :sid and (:status = '' or l.status = :status) and u.role = 'STUDENT'
              and u.profileId in (select s.id from Student s join Section sec on sec.id = s.sectionId where sec.classTeacherId = :teacherId)
            """)
    Page<LeaveResponse> forClassTeacher(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId,
                                        @Param("status") String status, Pageable p);

    @Query("""
            select count(l) > 0 from LeaveRequest l join com.schoolmanagement.user.User u on u.id = l.userId
            where l.id = :id and u.role = 'STUDENT'
              and u.profileId in (select s.id from Student s join Section sec on sec.id = s.sectionId where sec.classTeacherId = :teacherId)
            """)
    boolean isStudentLeaveOfClassTeacher(@Param("id") Long id, @Param("teacherId") Long teacherId);
}
