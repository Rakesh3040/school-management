package com.schoolmanagement.school;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.math.BigDecimal;

/** School profile (name, address, contact) of the caller's own school. */
@RestController
@RequestMapping("/api/v1/school")
public class SchoolController {

    public record SchoolProfile(Long id, String code, @NotBlank String name, String address, String phone, @Email String email,
                                @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal campusLatitude,
                                @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal campusLongitude,
                                @Min(1) @Max(10000) Integer geofenceRadiusMeters,
                                LocalTime shiftStart, LocalTime shiftEnd,
                                @Min(0) @Max(240) int shiftGraceMinutes, @NotBlank String timezoneId) {}

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public SchoolController(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @GetMapping
    public SchoolProfile get() {
        return jdbc.queryForObject("""
                select id, code, name, address, phone, email, campus_latitude, campus_longitude,
                       geofence_radius_m, shift_start, shift_end, shift_grace_minutes, timezone_id
                from schools where id = ?
                """, (rs, i) -> new SchoolProfile(rs.getLong("id"), rs.getString("code"), rs.getString("name"),
                rs.getString("address"), rs.getString("phone"), rs.getString("email"),
                rs.getBigDecimal("campus_latitude"), rs.getBigDecimal("campus_longitude"),
                (Integer) rs.getObject("geofence_radius_m"),
                rs.getTime("shift_start") == null ? null : rs.getTime("shift_start").toLocalTime(),
                rs.getTime("shift_end") == null ? null : rs.getTime("shift_end").toLocalTime(),
                rs.getInt("shift_grace_minutes"), rs.getString("timezone_id")), CurrentUser.schoolId());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ApiResponse<SchoolProfile> update(@Valid @RequestBody SchoolProfile p) {
        if ((p.campusLatitude() == null) != (p.campusLongitude() == null)) {
            throw new com.schoolmanagement.common.exception.BadRequestException("Campus latitude and longitude must be configured together");
        }
        if (p.campusLatitude() != null && p.geofenceRadiusMeters() == null) {
            throw new com.schoolmanagement.common.exception.BadRequestException("A geofence radius is required when campus coordinates are configured");
        }
        if ((p.shiftStart() == null) != (p.shiftEnd() == null)) {
            throw new com.schoolmanagement.common.exception.BadRequestException("Shift start and end times must be configured together");
        }
        if (p.shiftStart() != null && !p.shiftEnd().isAfter(p.shiftStart())) {
            throw new com.schoolmanagement.common.exception.BadRequestException("School shift end must be later than shift start");
        }
        try {
            ZoneId.of(p.timezoneId());
        } catch (RuntimeException ex) {
            throw new com.schoolmanagement.common.exception.BadRequestException("Timezone must be a valid IANA timezone");
        }
        SchoolProfile old = get();
        jdbc.update("""
                update schools set name = ?, address = ?, phone = ?, email = ?, campus_latitude = ?,
                    campus_longitude = ?, geofence_radius_m = ?, shift_start = ?, shift_end = ?,
                    shift_grace_minutes = ?, timezone_id = ?, updated_at = ? where id = ?
                """, p.name().trim(), p.address(), p.phone(), p.email(), p.campusLatitude(), p.campusLongitude(),
                p.geofenceRadiusMeters(), p.shiftStart(), p.shiftEnd(), p.shiftGraceMinutes(), p.timezoneId().trim(),
                LocalDateTime.now(), CurrentUser.schoolId());
        SchoolProfile updated = get();
        audit.logChange("UPDATE", "School", CurrentUser.schoolId(), old, updated);
        return ApiResponse.ok(updated, "School profile saved");
    }
}
