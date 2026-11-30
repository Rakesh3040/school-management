package com.schoolmanagement.event;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "events")
@Getter
@Setter
public class SchoolEvent extends TenantEntity {
    @Column(nullable = false)
    private String title;
    @Column(columnDefinition = "TEXT")
    private String description;
    @Column(name = "event_date", nullable = false)
    private LocalDate eventDate;
    @Column(name = "start_time")
    private LocalTime startTime;
    @Column(name = "end_time")
    private LocalTime endTime;
    private String location;
    @Column(name = "target_audience", nullable = false, length = 12)
    private String targetAudience = "ALL";
    @Column(nullable = false, length = 12)
    private String status = "SCHEDULED";
}
