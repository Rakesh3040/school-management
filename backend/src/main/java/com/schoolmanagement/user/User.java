package com.schoolmanagement.user;

import com.schoolmanagement.common.entity.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User extends TenantEntity {

    @Column(nullable = false, unique = true, length = 80)
    private String username;

    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    /** id of the teacher / student / parent row this login belongs to (null for admins). */
    @Column(name = "profile_id")
    private Long profileId;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;
}
