package com.schoolmanagement.school;

import com.schoolmanagement.common.audit.AuditService;
import com.schoolmanagement.common.response.ApiResponse;
import com.schoolmanagement.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;

/** School profile (name, address, contact) of the caller's own school. */
@RestController
@RequestMapping("/api/v1/school")
public class SchoolController {

    public record SchoolProfile(Long id, String code, @NotBlank String name, String address, String phone, @Email String email) {}

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public SchoolController(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    @GetMapping
    public SchoolProfile get() {
        return jdbc.queryForObject("select id, code, name, address, phone, email from schools where id = ?",
                (rs, i) -> new SchoolProfile(rs.getLong("id"), rs.getString("code"), rs.getString("name"),
                        rs.getString("address"), rs.getString("phone"), rs.getString("email")), CurrentUser.schoolId());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ApiResponse<SchoolProfile> update(@Valid @RequestBody SchoolProfile p) {
        SchoolProfile old = get();
        jdbc.update("update schools set name = ?, address = ?, phone = ?, email = ?, updated_at = ? where id = ?",
                p.name().trim(), p.address(), p.phone(), p.email(), LocalDateTime.now(), CurrentUser.schoolId());
        SchoolProfile updated = get();
        audit.logChange("UPDATE", "School", CurrentUser.schoolId(), old, updated);
        return ApiResponse.ok(updated, "School profile saved");
    }
}
