package com.schoolmanagement.security;

import com.schoolmanagement.user.Role;

/** Authenticated principal built from the verified JWT. */
public record AuthUser(Long id, Long schoolId, String username, String fullName, Role role, Long profileId, String tenant) {}
