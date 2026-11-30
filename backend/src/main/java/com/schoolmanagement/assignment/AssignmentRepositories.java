package com.schoolmanagement.assignment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public final class AssignmentRepositories {
    private AssignmentRepositories() {}

    public interface AssignmentRepository extends JpaRepository<Assignment, Long> {
        Optional<Assignment> findByIdAndSchoolId(Long id, Long schoolId);

        String FROM = """
                from Assignment a
                join com.schoolmanagement.academic.Subject sub on sub.id = a.subjectId
                join com.schoolmanagement.academic.SchoolClass c on c.id = a.classId
                join com.schoolmanagement.academic.Section sec on sec.id = a.sectionId
                """;

        /** Teacher (own) / admin (all) view. */
        @Query(value = "select new com.schoolmanagement.assignment.AssignmentListResponse(a.id, a.title, sub.subjectName, c.name, sec.name, "
                + "a.classId, a.sectionId, a.dueDate, a.maxMarks, a.status, 'N/A', null, a.description, a.attachmentUrl) " + FROM + """
                where a.schoolId = :sid and (:teacherId is null or a.teacherId = :teacherId)
                  and (:classId is null or a.classId = :classId) and (:sectionId is null or a.sectionId = :sectionId)
                  and (:subjectId is null or a.subjectId = :subjectId)
                  and (:search = '' or lower(a.title) like :like)
                """,
                countQuery = "select count(a) from Assignment a where a.schoolId = :sid and (:teacherId is null or a.teacherId = :teacherId) "
                        + "and (:classId is null or a.classId = :classId) and (:sectionId is null or a.sectionId = :sectionId) "
                        + "and (:subjectId is null or a.subjectId = :subjectId) and (:search = '' or lower(a.title) like :like)")
        Page<AssignmentListResponse> searchForStaff(@Param("sid") Long schoolId, @Param("teacherId") Long teacherId,
                                                    @Param("classId") Long classId, @Param("sectionId") Long sectionId,
                                                    @Param("subjectId") Long subjectId, @Param("search") String search,
                                                    @Param("like") String like, Pageable pageable);

        /** Student / parent view: includes the child's own submission status. */
        @Query(value = "select new com.schoolmanagement.assignment.AssignmentListResponse(a.id, a.title, sub.subjectName, c.name, sec.name, "
                + "a.classId, a.sectionId, a.dueDate, a.maxMarks, a.status, coalesce(sb.status, 'ASSIGNED'), sb.marks, a.description, a.attachmentUrl) " + FROM + """
                left join AssignmentSubmission sb on sb.assignmentId = a.id and sb.studentId = :studentId
                where a.schoolId = :sid and a.classId = :classId and a.sectionId = :sectionId
                  and (:subjectId is null or a.subjectId = :subjectId)
                  and (:search = '' or lower(a.title) like :like)
                """,
                countQuery = "select count(a) from Assignment a where a.schoolId = :sid and a.classId = :classId and a.sectionId = :sectionId "
                        + "and (:subjectId is null or a.subjectId = :subjectId) and (:search = '' or lower(a.title) like :like)")
        Page<AssignmentListResponse> searchForStudent(@Param("sid") Long schoolId, @Param("studentId") Long studentId,
                                                      @Param("classId") Long classId, @Param("sectionId") Long sectionId,
                                                      @Param("subjectId") Long subjectId, @Param("search") String search,
                                                      @Param("like") String like, Pageable pageable);
    }

    public interface SubmissionRepository extends JpaRepository<AssignmentSubmission, Long> {
        Optional<AssignmentSubmission> findByAssignmentIdAndStudentId(Long assignmentId, Long studentId);

        @Query("""
                select new com.schoolmanagement.assignment.SubmissionRow(s.id, concat(s.firstName, ' ', s.lastName), s.rollNumber,
                       sb.id, coalesce(sb.status, 'ASSIGNED'), sb.submittedAt, sb.marks, sb.feedback, sb.remarks, sb.attachmentUrl)
                from Student s left join AssignmentSubmission sb on sb.studentId = s.id and sb.assignmentId = :assignmentId
                where s.schoolId = :sid and s.classId = :classId and s.sectionId = :sectionId and s.deleted = false and s.status = 'ACTIVE'
                order by s.rollNumber, s.firstName
                """)
        List<SubmissionRow> rows(@Param("sid") Long schoolId, @Param("assignmentId") Long assignmentId,
                                 @Param("classId") Long classId, @Param("sectionId") Long sectionId);
    }
}
