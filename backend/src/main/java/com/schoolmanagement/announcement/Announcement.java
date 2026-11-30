package com.schoolmanagement.announcement;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "announcements")
@Getter
@Setter
public class Announcement extends TenantEntity {
    @Column(nullable = false)
    private String title;
    @Column(columnDefinition = "TEXT")
    private String description;
    /** ALL | STUDENTS | TEACHERS | PARENTS | CLASS | SECTION */
    @Column(name = "target_audience", nullable = false, length = 12)
    private String targetAudience = "ALL";
    @Column(name = "class_id")
    private Long classId;
    @Column(name = "section_id")
    private Long sectionId;
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date")
    private LocalDate endDate;
    @Column(name = "attachment_url")
    private String attachmentUrl;
    @Column(nullable = false, length = 12)
    private String status = "PUBLISHED";
    @Column(name = "created_by", nullable = false)
    private Long createdBy;
}
