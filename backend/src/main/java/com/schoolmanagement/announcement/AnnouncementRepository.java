package com.schoolmanagement.announcement;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    Optional<Announcement> findByIdAndSchoolId(Long id, Long schoolId);

    /** Admin sees everything; everybody else only active announcements addressed to them (or created by them). */
    @Query("""
            select a from Announcement a
            where a.schoolId = :sid and (:admin = true or a.createdBy = :userId or (
                  a.status = 'PUBLISHED' and a.startDate <= :today and (a.endDate is null or a.endDate >= :today)
                  and (a.targetAudience = 'ALL' or a.targetAudience = :audience
                       or (a.targetAudience = 'CLASS' and a.classId in :classIds)
                       or (a.targetAudience = 'SECTION' and a.sectionId in :sectionIds))))
            """)
    Page<Announcement> visible(@Param("sid") Long schoolId, @Param("admin") boolean admin, @Param("userId") Long userId,
                               @Param("today") LocalDate today, @Param("audience") String audience,
                               @Param("classIds") java.util.List<Long> classIds,
                               @Param("sectionIds") java.util.List<Long> sectionIds, Pageable p);
}
