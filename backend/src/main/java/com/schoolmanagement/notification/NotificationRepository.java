package com.schoolmanagement.notification;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    @Query("select n from Notification n where n.userId = :uid and (:unreadOnly = false or n.readStatus = false)")
    Page<Notification> findForUser(@Param("uid") Long userId, @Param("unreadOnly") boolean unreadOnly, Pageable pageable);

    long countByUserIdAndReadStatusFalse(Long userId);

    @Modifying
    @Query("update Notification n set n.readStatus = true where n.id = :id and n.userId = :uid")
    int markRead(@Param("id") Long id, @Param("uid") Long userId);

    @Modifying
    @Query("update Notification n set n.readStatus = true where n.userId = :uid and n.readStatus = false")
    int markAllRead(@Param("uid") Long userId);
}
