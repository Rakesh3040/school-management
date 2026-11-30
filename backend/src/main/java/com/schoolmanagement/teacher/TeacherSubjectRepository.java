package com.schoolmanagement.teacher;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface TeacherSubjectRepository extends JpaRepository<TeacherSubject, Long> {

    Optional<TeacherSubject> findByIdAndSchoolId(Long id, Long schoolId);

    @Query("select count(ts) > 0 from TeacherSubject ts where ts.teacherId = :t and ts.classId = :c and ts.sectionId = :s")
    boolean teaches(@Param("t") Long teacherId, @Param("c") Long classId, @Param("s") Long sectionId);

    @Query("select count(ts) > 0 from TeacherSubject ts where ts.teacherId = :t and ts.classId = :c and ts.sectionId = :s and ts.subjectId = :sub")
    boolean teachesSubject(@Param("t") Long teacherId, @Param("c") Long classId, @Param("s") Long sectionId, @Param("sub") Long subjectId);

    @Query("select count(sec) > 0 from Section sec where sec.id = :s and sec.classId = :c and sec.classTeacherId = :t")
    boolean isClassTeacher(@Param("t") Long teacherId, @Param("c") Long classId, @Param("s") Long sectionId);

    @Query("select distinct ts.classId from TeacherSubject ts where ts.teacherId = :t")
    List<Long> classIdsOf(@Param("t") Long teacherId);

    @Query("select distinct ts.sectionId from TeacherSubject ts where ts.teacherId = :t")
    List<Long> sectionIdsOf(@Param("t") Long teacherId);

    @Query("""
            select new com.schoolmanagement.teacher.TeacherSubjectResponse(ts.id, ts.teacherId,
                   concat(t.firstName, ' ', t.lastName), ts.subjectId, sub.subjectName,
                   ts.classId, c.name, ts.sectionId, sec.name)
            from TeacherSubject ts
            join Teacher t on t.id = ts.teacherId
            join com.schoolmanagement.academic.Subject sub on sub.id = ts.subjectId
            join com.schoolmanagement.academic.SchoolClass c on c.id = ts.classId
            join com.schoolmanagement.academic.Section sec on sec.id = ts.sectionId
            where ts.schoolId = :sid and (:teacherId is null or ts.teacherId = :teacherId)
            """)
    List<TeacherSubjectResponse> findDetailed(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId);

    @Query(value = """
            select new com.schoolmanagement.teacher.TeacherSubjectResponse(ts.id, ts.teacherId,
                   concat(t.firstName, ' ', t.lastName), ts.subjectId, sub.subjectName,
                   ts.classId, c.name, ts.sectionId, sec.name)
            from TeacherSubject ts
            join Teacher t on t.id = ts.teacherId
            join com.schoolmanagement.academic.Subject sub on sub.id = ts.subjectId
            join com.schoolmanagement.academic.SchoolClass c on c.id = ts.classId
            join com.schoolmanagement.academic.Section sec on sec.id = ts.sectionId
            where ts.schoolId = :sid and (:teacherId is null or ts.teacherId = :teacherId)
            """,
            countQuery = """
            select count(ts) from TeacherSubject ts
            where ts.schoolId = :sid and (:teacherId is null or ts.teacherId = :teacherId)
            """)
    Page<TeacherSubjectResponse> findDetailedPaged(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId,
                                                  Pageable pageable);

    @Query("""
            select new com.schoolmanagement.teacher.ScopeItem(c.id, c.name, sec.id, sec.name)
            from com.schoolmanagement.academic.Section sec
            join com.schoolmanagement.academic.SchoolClass c on c.id = sec.classId
            where sec.schoolId = :sid and sec.classTeacherId = :t
            """)
    List<ScopeItem> classTeacherSections(@Param("sid") Long schoolId, @Param("t") Long teacherId);

    @Query("""
            select distinct new com.schoolmanagement.teacher.ScopeItem(c.id, c.name, sec.id, sec.name)
            from TeacherSubject ts
            join com.schoolmanagement.academic.SchoolClass c on c.id = ts.classId
            join com.schoolmanagement.academic.Section sec on sec.id = ts.sectionId
            where ts.schoolId = :sid and ts.teacherId = :t
            """)
    List<ScopeItem> taughtSections(@Param("sid") Long schoolId, @Param("t") Long teacherId);
}
