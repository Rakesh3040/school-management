package com.schoolmanagement.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Delivers notifications after the business transaction committed, on a separate thread.
 * Failures are logged and never propagate to the caller. Add EMAIL / SMS / PUSH senders here
 * (or in a Kafka consumer) without touching the business services.
 */
@Component
public class NotificationListener {

    private static final Logger log = LoggerFactory.getLogger(NotificationListener.class);
    private static final String INSERT = """
            insert into notifications (school_id, user_id, title, message, type, channel, status, read_status, created_at, updated_at)
            values (?, ?, ?, ?, ?, 'IN_APP', 'SENT', false, ?, ?)
            """;

    private final JdbcTemplate jdbc;

    public NotificationListener(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void on(NotificationEvent e) {
        try {
            Timestamp now = Timestamp.valueOf(LocalDateTime.now());
            String message = e.message().length() > 500 ? e.message().substring(0, 497) + "..." : e.message();
            List<Object[]> batch = new ArrayList<>();
            for (Long userId : e.userIds()) {
                batch.add(new Object[]{e.schoolId(), userId, e.title(), message, e.type().name(), now, now});
            }
            for (int i = 0; i < batch.size(); i += 1000) {
                jdbc.batchUpdate(INSERT, batch.subList(i, Math.min(i + 1000, batch.size())));
            }
        } catch (Exception ex) {
            log.error("Notification delivery failed ({} recipients): {}", e.userIds().size(), ex.getMessage(), ex);
        }
    }
}
