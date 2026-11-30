package com.schoolmanagement.event;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface EventRepository extends JpaRepository<SchoolEvent, Long> {
    Optional<SchoolEvent> findByIdAndSchoolId(Long id, Long schoolId);

    @Query("""
            select e from SchoolEvent e where e.schoolId = :sid and (:admin = true or e.targetAudience = 'ALL' or e.targetAudience = :audience)
              and (:upcomingOnly = false or e.eventDate >= :today)
            """)
    Page<SchoolEvent> visible(@Param("sid") Long schoolId, @Param("admin") boolean admin, @Param("audience") String audience,
                              @Param("upcomingOnly") boolean upcomingOnly, @Param("today") LocalDate today, Pageable p);
}
