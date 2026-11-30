package com.schoolmanagement.parent;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ParentRepository extends JpaRepository<Parent, Long> {
    Optional<Parent> findByIdAndSchoolIdAndDeletedFalse(Long id, Long schoolId);
    boolean existsBySchoolIdAndParentCode(Long schoolId, String parentCode);
    long countBySchoolIdAndDeletedFalse(Long schoolId);

    @Query("""
            select p from Parent p where p.schoolId = :sid and p.deleted = false
              and (:search = '' or lower(p.firstName) like :like or lower(p.lastName) like :like
                   or lower(concat(p.firstName, ' ', p.lastName)) like :like
                   or lower(p.parentCode) like :like or p.phone like :like)
              and (:status = '' or p.status = :status)
            """)
    Page<Parent> search(@Param("sid") Long schoolId, @Param("search") String search, @Param("like") String like,
                        @Param("status") String status, Pageable pageable);
}
