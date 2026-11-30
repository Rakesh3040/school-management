package com.schoolmanagement.student;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StudentRepository extends JpaRepository<Student, Long> {

    Optional<Student> findByIdAndSchoolIdAndDeletedFalse(Long id, Long schoolId);
    boolean existsBySchoolIdAndAdmissionNumber(Long schoolId, String admissionNumber);
    long countBySchoolIdAndDeletedFalse(Long schoolId);

    @Query("select s.admissionNumber from Student s where s.schoolId = :sid and s.admissionNumber in :numbers")
    List<String> findExistingAdmissionNumbers(@Param("sid") Long schoolId, @Param("numbers") Collection<String> numbers);

    @Query("select s.id from Student s where s.schoolId = :sid and s.deleted = false and s.classId = :classId and s.sectionId = :sectionId and s.status = 'ACTIVE'")
    List<Long> findActiveIdsByClassSection(@Param("sid") Long schoolId, @Param("classId") Long classId, @Param("sectionId") Long sectionId);

    @Query("select s.id from Student s where s.schoolId = :sid and s.deleted = false and s.classId = :classId and s.status = 'ACTIVE'")
    List<Long> findActiveIdsByClass(@Param("sid") Long schoolId, @Param("classId") Long classId);

    @Query("select count(s) from Student s where s.schoolId = :sid and s.deleted = false and s.classId = :classId")
    long countByClass(@Param("sid") Long schoolId, @Param("classId") Long classId);

    /**
     * Server-side search / filter / paging, already scoped to what the caller may see:
     * ADMIN = whole school, TEACHER = assigned class/sections, PARENT = own children, STUDENT = self.
     */
    @Query(value = """
            select new com.schoolmanagement.student.StudentListResponse(
                s.id, s.studentCode, s.admissionNumber, concat(s.firstName, ' ', s.lastName),
                c.name, sec.name, s.rollNumber, s.phone, s.status, s.profilePhoto is not null, s.classId, s.sectionId)
            from Student s
            left join SchoolClass c on c.id = s.classId
            left join Section sec on sec.id = s.sectionId
            where s.schoolId = :sid and s.deleted = false
              and (:search = '' or lower(s.firstName) like :like or lower(s.lastName) like :like
                   or lower(concat(s.firstName, ' ', s.lastName)) like :like
                   or lower(s.admissionNumber) like :like or s.phone like :like)
              and (:classId is null or s.classId = :classId)
              and (:sectionId is null or s.sectionId = :sectionId)
              and (:status = '' or s.status = :status)
              and (:role = 'ADMIN'
                   or (:role = 'TEACHER' and (
                        exists (select 1 from TeacherSubject ts where ts.teacherId = :profileId
                                and ts.classId = s.classId and ts.sectionId = s.sectionId)
                        or exists (select 1 from Section cs where cs.id = s.sectionId and cs.classTeacherId = :profileId)))
                   or (:role = 'PARENT' and s.id in (select sp.studentId from StudentParent sp where sp.parentId = :profileId))
                   or (:role = 'STUDENT' and s.id = :profileId))
            """,
            countQuery = """
            select count(s) from Student s
            where s.schoolId = :sid and s.deleted = false
              and (:search = '' or lower(s.firstName) like :like or lower(s.lastName) like :like
                   or lower(concat(s.firstName, ' ', s.lastName)) like :like
                   or lower(s.admissionNumber) like :like or s.phone like :like)
              and (:classId is null or s.classId = :classId)
              and (:sectionId is null or s.sectionId = :sectionId)
              and (:status = '' or s.status = :status)
              and (:role = 'ADMIN'
                   or (:role = 'TEACHER' and (
                        exists (select 1 from TeacherSubject ts where ts.teacherId = :profileId
                                and ts.classId = s.classId and ts.sectionId = s.sectionId)
                        or exists (select 1 from Section cs where cs.id = s.sectionId and cs.classTeacherId = :profileId)))
                   or (:role = 'PARENT' and s.id in (select sp.studentId from StudentParent sp where sp.parentId = :profileId))
                   or (:role = 'STUDENT' and s.id = :profileId))
            """)
    Page<StudentListResponse> search(@Param("sid") Long schoolId, @Param("search") String search, @Param("like") String like,
                                     @Param("classId") Long classId, @Param("sectionId") Long sectionId,
                                     @Param("status") String status, @Param("role") String role,
                                     @Param("profileId") Long profileId, Pageable pageable);
}
