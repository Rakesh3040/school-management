package com.schoolmanagement.security;

import com.schoolmanagement.user.Role;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {
    private CurrentUser() {}

    public static AuthUser getOrNull() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        return a != null && a.getPrincipal() instanceof AuthUser u ? u : null;
    }

    public static AuthUser get() {
        AuthUser u = getOrNull();
        if (u == null) {
            throw new AccessDeniedException("Not authenticated");
        }
        return u;
    }

    public static Long schoolId() { return get().schoolId(); }
    public static Long id() { return get().id(); }
    public static Role role() { return get().role(); }
    public static boolean is(Role r) { return get().role() == r; }
}
