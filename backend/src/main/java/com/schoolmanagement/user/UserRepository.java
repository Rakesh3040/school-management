package com.schoolmanagement.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
    Optional<User> findByRoleAndProfileId(Role role, Long profileId);

    @Query("select u.id from User u where u.schoolId = :schoolId and u.role = :role")
    List<Long> findIdsBySchoolAndRole(@Param("schoolId") Long schoolId, @Param("role") Role role);

    @Query("select u.id from User u where u.role = :role and u.profileId in :profileIds")
    List<Long> findIdsByRoleAndProfileIds(@Param("role") Role role, @Param("profileIds") List<Long> profileIds);

    long countBySchoolIdAndRole(Long schoolId, Role role);

    @Query("select u.id from User u where u.schoolId = :schoolId and u.status = 'ACTIVE'")
    List<Long> findAllIdsBySchool(@Param("schoolId") Long schoolId);
}
