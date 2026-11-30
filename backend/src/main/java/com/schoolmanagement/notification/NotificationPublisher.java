package com.schoolmanagement.notification;

import com.schoolmanagement.student.StudentParentRepository;
import com.schoolmanagement.user.Role;
import com.schoolmanagement.user.UserRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Entry point for all notifications. Today the event is consumed in-process (NotificationListener);
 * to move to Kafka, publish the same NotificationEvent to a topic here instead.
 */
@Component
public class NotificationPublisher {

    private final ApplicationEventPublisher events;
    private final UserRepository users;
    private final StudentParentRepository links;

    public NotificationPublisher(ApplicationEventPublisher events, UserRepository users, StudentParentRepository links) {
        this.events = events;
        this.users = users;
        this.links = links;
    }

    public void publish(Long schoolId, Collection<Long> userIds, String title, String message, NotificationType type) {
        if (userIds == null || userIds.isEmpty()) return;
        events.publishEvent(new NotificationEvent(schoolId, Set.copyOf(userIds), title, message, type));
    }

    /** Login accounts of the given students and of all their parents. */
    public Set<Long> userIdsForStudents(List<Long> studentIds) {
        Set<Long> ids = new LinkedHashSet<>();
        if (studentIds == null || studentIds.isEmpty()) return ids;
        ids.addAll(users.findIdsByRoleAndProfileIds(Role.STUDENT, studentIds));
        List<Long> parentIds = links.findParentIdsByStudentIds(studentIds);
        if (!parentIds.isEmpty()) {
            ids.addAll(users.findIdsByRoleAndProfileIds(Role.PARENT, parentIds));
        }
        return ids;
    }

    public void toStudentsAndParents(Long schoolId, List<Long> studentIds, String title, String message, NotificationType type) {
        publish(schoolId, userIdsForStudents(studentIds), title, message, type);
    }

    public void toParentsOnly(Long schoolId, List<Long> studentIds, String title, String message, NotificationType type) {
        if (studentIds.isEmpty()) return;
        List<Long> parentIds = links.findParentIdsByStudentIds(studentIds);
        if (parentIds.isEmpty()) return;
        publish(schoolId, users.findIdsByRoleAndProfileIds(Role.PARENT, parentIds), title, message, type);
    }
}
