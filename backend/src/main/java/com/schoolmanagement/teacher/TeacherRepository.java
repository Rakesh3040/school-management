package com.schoolmanagement.teacher;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface TeacherRepository extends JpaRepository<Teacher, Long> {
    Optional<Teacher> findByIdAndSchoolIdAndDeletedFalse(Long id, Long schoolId);
    boolean existsBySchoolIdAndEmployeeCode(Long schoolId, String code);
    long countBySchoolIdAndDeletedFalse(Long schoolId);

    @Query("select t from Teacher t where t.schoolId = :sid and t.deleted = false and t.status = 'ACTIVE' order by t.firstName")
    List<Teacher> findActive(@Param("sid") Long schoolId);

    @Query("""
            select t from Teacher t where t.schoolId = :sid and t.deleted = false
              and (:search = '' or lower(t.firstName) like :like or lower(t.lastName) like :like
                   or lower(concat(t.firstName, ' ', t.lastName)) like :like
                   or lower(t.employeeCode) like :like or t.phone like :like)
              and (:status = '' or t.status = :status)
            """)
    Page<Teacher> search(@Param("sid") Long schoolId, @Param("search") String search, @Param("like") String like,
                         @Param("status") String status, Pageable pageable);
}
