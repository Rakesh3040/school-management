package com.schoolmanagement.examination;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public final class ExamRepositories {
    private ExamRepositories() {}

    public interface ExamRepository extends JpaRepository<Exam, Long> {
        Optional<Exam> findByIdAndSchoolId(Long id, Long schoolId);

        @Query("select e from Exam e where e.schoolId = :sid and (:search = '' or lower(e.name) like :like)")
        Page<Exam> search(@Param("sid") Long schoolId, @Param("search") String search, @Param("like") String like, Pageable p);
    }

    public interface ExamScheduleRepository extends JpaRepository<ExamSchedule, Long> {
        Optional<ExamSchedule> findByIdAndSchoolId(Long id, Long schoolId);
        boolean existsByExamIdAndClassIdAndSubjectId(Long examId, Long classId, Long subjectId);

        String SELECT = """
                select new com.schoolmanagement.examination.ScheduleResponse(es.id, e.id, e.name, es.classId, c.name, es.subjectId,
                       sub.subjectName, es.examDate, es.startTime, es.endTime, es.maxMarks, es.passMarks)
                from ExamSchedule es
                join Exam e on e.id = es.examId
                join com.schoolmanagement.academic.SchoolClass c on c.id = es.classId
                join com.schoolmanagement.academic.Subject sub on sub.id = es.subjectId
                """;

        @Query(SELECT + """
                where es.schoolId = :sid and (:examId is null or es.examId = :examId)
                  and (:classId is null or es.classId = :classId) order by es.examDate, es.startTime
                """)
        List<ScheduleResponse> find(@Param("sid") Long schoolId, @Param("examId") Long examId, @Param("classId") Long classId);

        @Query(SELECT + """
                where es.schoolId = :sid and es.examDate >= :from and (:allClasses = true or es.classId in :classIds)
                order by es.examDate, es.startTime
                """)
        List<ScheduleResponse> upcoming(@Param("sid") Long schoolId, @Param("from") LocalDate from,
                                        @Param("allClasses") boolean allClasses, @Param("classIds") List<Long> classIds, Pageable limit);
    }

    public interface StudentMarkRepository extends JpaRepository<StudentMark, Long> {

        @Query("select m from StudentMark m where m.examScheduleId = :scheduleId and m.studentId in :studentIds")
        List<StudentMark> findForStudents(@Param("scheduleId") Long scheduleId, @Param("studentIds") List<Long> studentIds);

        @Query("""
                select new com.schoolmanagement.examination.MarkRow(s.id, concat(s.firstName, ' ', s.lastName), s.rollNumber,
                       m.marksObtained, m.grade, m.remarks, coalesce(m.status, 'DRAFT'))
                from Student s left join StudentMark m on m.studentId = s.id and m.examScheduleId = :scheduleId
                where s.schoolId = :sid and s.classId = :classId and s.sectionId = :sectionId and s.deleted = false and s.status = 'ACTIVE'
                order by s.rollNumber, s.firstName
                """)
        List<MarkRow> roster(@Param("sid") Long schoolId, @Param("scheduleId") Long scheduleId,
                             @Param("classId") Long classId, @Param("sectionId") Long sectionId);

        @Query("""
                select new com.schoolmanagement.examination.StudentMarkResponse(m.id, e.id, e.name, sub.subjectName, es.maxMarks,
                       es.passMarks, m.marksObtained, m.grade, m.remarks, m.status)
                from StudentMark m
                join ExamSchedule es on es.id = m.examScheduleId
                join Exam e on e.id = es.examId
                join com.schoolmanagement.academic.Subject sub on sub.id = es.subjectId
                where m.studentId = :studentId and (:examId is null or e.id = :examId)
                  and (:onlyPublished = false or m.status = 'PUBLISHED')
                order by e.startDate desc, sub.subjectName
                """)
        List<StudentMarkResponse> forStudent(@Param("studentId") Long studentId, @Param("examId") Long examId,
                                             @Param("onlyPublished") boolean onlyPublished, Pageable limit);
    }

    public interface GradeRepository extends JpaRepository<Grade, Long> {
        List<Grade> findBySchoolIdOrderByMinPercentDesc(Long schoolId);
        void deleteBySchoolId(Long schoolId);
    }
}
