package com.schoolmanagement.academic;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Repository;
@Component
public class AcademicRepositories {

    private AcademicRepositories() {}

    @Repository
    public interface AcademicYearRepository extends JpaRepository<AcademicYear, Long> {
        Optional<AcademicYear> findByIdAndSchoolId(Long id, Long schoolId);
        List<AcademicYear> findBySchoolIdOrderByStartDateDesc(Long schoolId);
        Page<AcademicYear> findBySchoolId(Long schoolId, Pageable pageable);
        Optional<AcademicYear> findFirstBySchoolIdAndCurrentYearTrue(Long schoolId);

        @Modifying
        @Query("update AcademicYear a set a.currentYear = false where a.schoolId = :sid")
        void clearCurrent(@Param("sid") Long schoolId);
    }

    @Repository
    public interface SchoolClassRepository extends JpaRepository<SchoolClass, Long> {
        Optional<SchoolClass> findByIdAndSchoolId(Long id, Long schoolId);
        List<SchoolClass> findBySchoolIdOrderByDisplayOrderAscNameAsc(Long schoolId);
        long countBySchoolId(Long schoolId);

        @Query("""
                select c from SchoolClass c where c.schoolId = :sid
                and (:search = '' or lower(c.name) like concat('%', lower(:search), '%'))
                """)
        Page<SchoolClass> search(@Param("sid") Long schoolId, @Param("search") String search, Pageable pageable);
    }

    @Repository
    public interface SectionRepository extends JpaRepository<Section, Long> {
        Optional<Section> findByIdAndSchoolId(Long id, Long schoolId);
        List<Section> findBySchoolIdOrderByClassIdAscNameAsc(Long schoolId);
        long countBySchoolId(Long schoolId);

        @Query("""
                select s from Section s where s.schoolId = :sid
                and (:classId is null or s.classId = :classId)
                and (:search = '' or lower(s.name) like concat('%', lower(:search), '%'))
                """)
        Page<Section> search(@Param("sid") Long schoolId, @Param("classId") Long classId,
                             @Param("search") String search, Pageable pageable);
    }

    @Repository
    public interface SubjectRepository extends JpaRepository<Subject, Long> {
        Optional<Subject> findByIdAndSchoolId(Long id, Long schoolId);
        List<Subject> findBySchoolIdOrderBySubjectNameAsc(Long schoolId);
        boolean existsBySchoolIdAndSubjectCode(Long schoolId, String code);

        @Query("""
                select s from Subject s where s.schoolId = :sid
                and (:classId is null or s.classId = :classId)
                and (:search = '' or lower(s.subjectName) like concat('%', lower(:search), '%')
                     or lower(s.subjectCode) like concat('%', lower(:search), '%'))
                """)
        Page<Subject> search(@Param("sid") Long schoolId, @Param("classId") Long classId,
                             @Param("search") String search, Pageable pageable);
    }
}