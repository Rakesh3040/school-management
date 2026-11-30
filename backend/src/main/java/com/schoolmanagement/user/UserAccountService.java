package com.schoolmanagement.user;

import com.schoolmanagement.common.exception.ConflictException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates / updates login accounts that belong to teacher, student and parent profiles. */
@Service
public class UserAccountService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String defaultPassword;

    public UserAccountService(UserRepository users, PasswordEncoder encoder,
                              @Value("${app.default-password:Welcome@123}") String defaultPassword) {
        this.users = users;
        this.encoder = encoder;
        this.defaultPassword = defaultPassword;
    }

    @Transactional
    public User createFor(Long schoolId, Role role, Long profileId, String username, String fullName, String email) {
        if (users.existsByUsername(username)) {
            throw new ConflictException("Username already exists: " + username);
        }
        User u = new User();
        u.setSchoolId(schoolId);
        u.setUsername(username);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setRole(role);
        u.setProfileId(profileId);
        u.setPasswordHash(encoder.encode(defaultPassword));
        return users.save(u);
    }

    @Transactional
    public void syncProfile(Role role, Long profileId, String fullName, String email, String status) {
        users.findByRoleAndProfileId(role, profileId).ifPresent(u -> {
            u.setFullName(fullName);
            u.setEmail(email);
            u.setStatus("ACTIVE".equals(status) ? "ACTIVE" : "DISABLED");
        });
    }
}
