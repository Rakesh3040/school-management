package com.schoolmanagement.attendance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    @Query("""
            select new com.schoolmanagement.attendance.AttendanceRow(s.id, concat(s.firstName, ' ', s.lastName), s.rollNumber, a.status, a.remarks)
            from Student s left join Attendance a on a.studentId = s.id and a.attendanceDate = :date
            where s.schoolId = :sid and s.classId = :classId and s.sectionId = :sectionId and s.deleted = false and s.status = 'ACTIVE'
            order by s.rollNumber, s.firstName
            """)
    List<AttendanceRow> roster(@Param("sid") Long schoolId, @Param("classId") Long classId,
                               @Param("sectionId") Long sectionId, @Param("date") LocalDate date);

    @Query("select a from Attendance a where a.classId = :classId and a.sectionId = :sectionId and a.attendanceDate = :date")
    List<Attendance> findForClassDate(@Param("classId") Long classId, @Param("sectionId") Long sectionId, @Param("date") LocalDate date);

    @Query("select a from Attendance a where a.studentId = :studentId and a.attendanceDate between :from and :to order by a.attendanceDate")
    List<Attendance> findForStudent(@Param("studentId") Long studentId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select a.status, count(a) from Attendance a where a.studentId = :studentId and a.attendanceDate between :from and :to group by a.status")
    List<Object[]> countByStatus(@Param("studentId") Long studentId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select count(a) from Attendance a where a.classId = :classId and a.sectionId = :sectionId and a.attendanceDate = :date")
    long countForClassDate(@Param("classId") Long classId, @Param("sectionId") Long sectionId, @Param("date") LocalDate date);
}
