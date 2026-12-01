ALTER TABLE schools
    ADD COLUMN campus_latitude DECIMAL(10, 7) NULL,
    ADD COLUMN campus_longitude DECIMAL(10, 7) NULL,
    ADD COLUMN geofence_radius_m INT NULL,
    ADD COLUMN shift_start TIME NULL,
    ADD COLUMN shift_end TIME NULL,
    ADD COLUMN shift_grace_minutes SMALLINT NOT NULL DEFAULT 10,
    ADD COLUMN timezone_id VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

CREATE TABLE teacher_attendance (
    id                       BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id                BIGINT       NOT NULL,
    teacher_id               BIGINT       NOT NULL,
    attendance_date          DATE         NOT NULL,
    in_at                    DATETIME(6),
    out_at                   DATETIME(6),
    in_latitude              DECIMAL(10, 7),
    in_longitude             DECIMAL(10, 7),
    in_accuracy_m            DECIMAL(8, 2),
    out_latitude             DECIMAL(10, 7),
    out_longitude            DECIMAL(10, 7),
    out_accuracy_m           DECIMAL(8, 2),
    status                   VARCHAR(20)  NOT NULL,
    marked_by                BIGINT,
    in_override_by           BIGINT,
    in_override_reason       VARCHAR(500),
    out_override_by          BIGINT,
    out_override_reason      VARCHAR(500),
    in_reminder_sent_at      DATETIME(6),
    out_reminder_sent_at     DATETIME(6),
    created_at               DATETIME(6)  NOT NULL,
    updated_at               DATETIME(6)  NOT NULL,
    CONSTRAINT uq_teacher_attendance_day UNIQUE (school_id, teacher_id, attendance_date),
    CONSTRAINT fk_teacher_attendance_teacher FOREIGN KEY (teacher_id) REFERENCES teachers (id),
    CONSTRAINT fk_teacher_attendance_school FOREIGN KEY (school_id) REFERENCES schools (id),
    CONSTRAINT fk_teacher_attendance_marker FOREIGN KEY (marked_by) REFERENCES users (id),
    CONSTRAINT fk_teacher_attendance_in_override FOREIGN KEY (in_override_by) REFERENCES users (id),
    CONSTRAINT fk_teacher_attendance_out_override FOREIGN KEY (out_override_by) REFERENCES users (id),
    CONSTRAINT ck_teacher_attendance_in_lat CHECK (in_latitude IS NULL OR in_latitude BETWEEN -90 AND 90),
    CONSTRAINT ck_teacher_attendance_in_lon CHECK (in_longitude IS NULL OR in_longitude BETWEEN -180 AND 180),
    CONSTRAINT ck_teacher_attendance_out_lat CHECK (out_latitude IS NULL OR out_latitude BETWEEN -90 AND 90),
    CONSTRAINT ck_teacher_attendance_out_lon CHECK (out_longitude IS NULL OR out_longitude BETWEEN -180 AND 180)
);
CREATE INDEX idx_teacher_attendance_date ON teacher_attendance (school_id, attendance_date, status);
CREATE INDEX idx_teacher_attendance_teacher_date ON teacher_attendance (school_id, teacher_id, attendance_date);

CREATE TABLE teacher_attendance_corrections (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id          BIGINT       NOT NULL,
    teacher_id         BIGINT       NOT NULL,
    request_number     VARCHAR(48)  NOT NULL,
    pending_key        VARCHAR(100),
    attendance_date    DATE         NOT NULL,
    request_type       VARCHAR(24)  NOT NULL,
    requested_in_time  TIME,
    requested_out_time TIME,
    reason             VARCHAR(500) NOT NULL,
    attachment_key     VARCHAR(100),
    status             VARCHAR(12)  NOT NULL DEFAULT 'PENDING',
    reviewed_by        BIGINT,
    reviewed_at        DATETIME(6),
    review_note        VARCHAR(500),
    created_at         DATETIME(6)  NOT NULL,
    updated_at         DATETIME(6)  NOT NULL,
    CONSTRAINT fk_teacher_attendance_correction_teacher FOREIGN KEY (teacher_id) REFERENCES teachers (id),
    CONSTRAINT fk_teacher_attendance_correction_school FOREIGN KEY (school_id) REFERENCES schools (id),
    CONSTRAINT fk_teacher_attendance_correction_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id),
    CONSTRAINT uq_teacher_attendance_request_number UNIQUE (school_id, request_number),
    CONSTRAINT uq_teacher_attendance_pending_key UNIQUE (school_id, pending_key),
    CONSTRAINT ck_teacher_attendance_correction_type CHECK (request_type IN ('MISSED_IN', 'MISSED_OUT', 'INCORRECT_TIME', 'NOT_RECORDED', 'INCORRECT_SHIFT')),
    CONSTRAINT ck_teacher_attendance_correction_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);
CREATE INDEX idx_teacher_attendance_correction_queue
    ON teacher_attendance_corrections (school_id, status, created_at);
CREATE INDEX idx_teacher_attendance_correction_teacher
    ON teacher_attendance_corrections (school_id, teacher_id, attendance_date);
