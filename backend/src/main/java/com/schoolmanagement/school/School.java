package com.schoolmanagement.school;

import java.math.BigDecimal;
import java.time.LocalTime;

import com.schoolmanagement.common.entity.BaseEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "schools")
@Getter
@Setter
public class School extends BaseEntity {
    @Column(nullable = false, unique = true, length = 30)
    private String code;
    @Column(nullable = false)
    private String name;
    private String address;
    private String phone;
    private String email;
    @Column(name = "campus_latitude", precision = 10, scale = 7)
    private BigDecimal campusLatitude;
    @Column(name = "campus_longitude", precision = 10, scale = 7)
    private BigDecimal campusLongitude;
    @Column(name = "geofence_radius_m")
    private Integer geofenceRadiusMeters;
    @Column(name = "shift_start")
    private LocalTime shiftStart;
    @Column(name = "shift_end")
    private LocalTime shiftEnd;
    @Column(name = "shift_grace_minutes", nullable = false)
    private Integer shiftGraceMinutes = 10;
    @Column(name = "timezone_id", nullable = false, length = 64)
    private String timezoneId = "Asia/Kolkata";
}
