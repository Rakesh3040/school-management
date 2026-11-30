package com.schoolmanagement.common.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    @Query("""
            select a from AuditLog a
            where a.schoolId = :schoolId
              and (:action = '' or a.action = :action)
              and (:entityType = '' or a.entityType = :entityType)
            """)
    Page<AuditLog> search(@Param("schoolId") Long schoolId, @Param("action") String action,
                          @Param("entityType") String entityType, Pageable pageable);
}
