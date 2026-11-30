package com.schoolmanagement.timetable;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface TimetableRepository extends JpaRepository<Timetable, Long> {

    Optional<Timetable> findByIdAndSchoolId(Long id, Long schoolId);

    String PROJECTION = """
            select new com.schoolmanagement.timetable.TimetableEntry(t.id, t.classId, c.name, t.sectionId, sec.name,
                   t.subjectId, sub.subjectName, t.teacherId, concat(te.firstName, ' ', te.lastName),
                   t.dayOfWeek, t.startTime, t.endTime, t.roomNumber)
            from Timetable t
            join com.schoolmanagement.academic.SchoolClass c on c.id = t.classId
            join com.schoolmanagement.academic.Section sec on sec.id = t.sectionId
            join com.schoolmanagement.academic.Subject sub on sub.id = t.subjectId
            join com.schoolmanagement.teacher.Teacher te on te.id = t.teacherId
            """;

    @Query(PROJECTION + " where t.schoolId = :sid and t.classId = :classId and t.sectionId = :sectionId order by t.dayOfWeek, t.startTime")
    List<TimetableEntry> forClassSection(@Param("sid") Long schoolId, @Param("classId") Long classId, @Param("sectionId") Long sectionId);

    @Query(PROJECTION + " where t.schoolId = :sid and t.teacherId = :teacherId order by t.dayOfWeek, t.startTime")
    List<TimetableEntry> forTeacher(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId);

    @Query(PROJECTION + " where t.schoolId = :sid and t.classId = :classId and t.sectionId = :sectionId and t.dayOfWeek = :day order by t.startTime")
    List<TimetableEntry> forClassSectionOnDay(@Param("sid") Long schoolId, @Param("classId") Long classId,
                                              @Param("sectionId") Long sectionId, @Param("day") String day);

    @Query(PROJECTION + " where t.schoolId = :sid and t.teacherId = :teacherId and t.dayOfWeek = :day order by t.startTime")
    List<TimetableEntry> forTeacherOnDay(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId, @Param("day") String day);

    /** Overlap check: same teacher (or same class/section) on the same day with intersecting time. */
    @Query("""
            select count(t) from Timetable t where t.schoolId = :sid and t.dayOfWeek = :day
              and t.startTime < :end and t.endTime > :start
              and (t.teacherId = :teacherId or (t.classId = :classId and t.sectionId = :sectionId))
              and (:ignoreId is null or t.id <> :ignoreId)
            """)
    long countOverlaps(@Param("sid") Long schoolId, @Param("day") String day, @Param("start") LocalTime start,
                       @Param("end") LocalTime end, @Param("teacherId") Long teacherId, @Param("classId") Long classId,
                       @Param("sectionId") Long sectionId, @Param("ignoreId") Long ignoreId);
}
