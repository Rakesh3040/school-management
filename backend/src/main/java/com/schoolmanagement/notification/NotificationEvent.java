package com.schoolmanagement.notification;

import java.util.Collection;

/** Published inside a business transaction, delivered only after that transaction commits. */
public record NotificationEvent(Long schoolId, Collection<Long> userIds, String title, String message, NotificationType type) {}
