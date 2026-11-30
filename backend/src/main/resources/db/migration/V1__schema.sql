-- School Management System : core schema (MySQL 8)
-- Every school-owned table carries school_id for multi-tenant readiness.

CREATE TABLE schools (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(30)  NOT NULL UNIQUE,
    name        VARCHAR(200) NOT NULL,
    address     VARCHAR(400),
    phone       VARCHAR(30),
    email       VARCHAR(150),
    created_at  DATETIME(6)  NOT NULL,
    updated_at  DATETIME(6)  NOT NULL
);

CREATE TABLE users (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id       BIGINT       NOT NULL,
    username        VARCHAR(80)  NOT NULL,
    email           VARCHAR(150),
    password_hash   VARCHAR(100) NOT NULL,
    full_name       VARCHAR(150) NOT NULL,
    role            VARCHAR(20)  NOT NULL,           -- ADMIN | TEACHER | STUDENT | PARENT
    profile_id      BIGINT,                          -- teacher / student / parent id
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    failed_attempts INT          NOT NULL DEFAULT 0,
    locked_until    DATETIME(6),
    last_login_at   DATETIME(6),
    created_at      DATETIME(6)  NOT NULL,
    updated_at      DATETIME(6)  NOT NULL,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT fk_users_school FOREIGN KEY (school_id) REFERENCES schools (id)
);
CREATE INDEX idx_users_school_role ON users (school_id, role);

CREATE TABLE refresh_tokens (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    token_hash  VARCHAR(64)  NOT NULL,               -- SHA-256 of the opaque token
    expires_at  DATETIME(6)  NOT NULL,
    revoked     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  DATETIME(6)  NOT NULL,
    updated_at  DATETIME(6)  NOT NULL,
    CONSTRAINT uq_refresh_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users (id)
);

-- ---------------------------------------------------------------- academic
CREATE TABLE academic_years (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id     BIGINT      NOT NULL,
    name          VARCHAR(30) NOT NULL,
    start_date    DATE        NOT NULL,
    end_date      DATE        NOT NULL,
    current_year  BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at    DATETIME(6) NOT NULL,
    updated_at    DATETIME(6) NOT NULL,
    CONSTRAINT uq_ay_school_name UNIQUE (school_id, name)
);

CREATE TABLE classes (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT      NOT NULL,
    academic_year_id  BIGINT      NOT NULL,
    name              VARCHAR(50) NOT NULL,
    display_order     INT         NOT NULL DEFAULT 0,
    created_at        DATETIME(6) NOT NULL,
    updated_at        DATETIME(6) NOT NULL,
    CONSTRAINT uq_class UNIQUE (school_id, academic_year_id, name),
    CONSTRAINT fk_class_ay FOREIGN KEY (academic_year_id) REFERENCES academic_years (id)
);

CREATE TABLE sections (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT      NOT NULL,
    class_id          BIGINT      NOT NULL,
    name              VARCHAR(30) NOT NULL,
    class_teacher_id  BIGINT,
    created_at        DATETIME(6) NOT NULL,
    updated_at        DATETIME(6) NOT NULL,
    CONSTRAINT uq_section UNIQUE (class_id, name),
    CONSTRAINT fk_section_class FOREIGN KEY (class_id) REFERENCES classes (id)
);

CREATE TABLE subjects (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id     BIGINT       NOT NULL,
    subject_code  VARCHAR(30)  NOT NULL,
    subject_name  VARCHAR(120) NOT NULL,
    description   VARCHAR(400),
    class_id      BIGINT,
    status        VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at    DATETIME(6)  NOT NULL,
    updated_at    DATETIME(6)  NOT NULL,
    CONSTRAINT uq_subject_code UNIQUE (school_id, subject_code)
);
CREATE INDEX idx_subject_class ON subjects (class_id);

-- ---------------------------------------------------------------- people
CREATE TABLE students (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT       NOT NULL,
    student_code      VARCHAR(30)  NOT NULL,
    admission_number  VARCHAR(30)  NOT NULL,
    first_name        VARCHAR(80)  NOT NULL,
    last_name         VARCHAR(80)  NOT NULL,
    date_of_birth     DATE,
    gender            VARCHAR(10),
    email             VARCHAR(150),
    phone             VARCHAR(30),
    admission_date    DATE,
    class_id          BIGINT,
    section_id        BIGINT,
    roll_number       INT,
    address           VARCHAR(300),
    city              VARCHAR(80),
    state             VARCHAR(80),
    postal_code       VARCHAR(15),
    status            VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    profile_photo     VARCHAR(300),
    deleted           BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at        DATETIME(6)  NOT NULL,
    updated_at        DATETIME(6)  NOT NULL,
    CONSTRAINT uq_student_admission UNIQUE (school_id, admission_number),
    CONSTRAINT uq_student_code UNIQUE (school_id, student_code)
);
CREATE INDEX idx_student_name          ON students (school_id, first_name, last_name);
CREATE INDEX idx_student_class_section ON students (school_id, class_id, section_id);
CREATE INDEX idx_student_status        ON students (school_id, status);
CREATE INDEX idx_student_phone         ON students (phone);

CREATE TABLE teachers (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id      BIGINT       NOT NULL,
    employee_code  VARCHAR(30)  NOT NULL,
    first_name     VARCHAR(80)  NOT NULL,
    last_name      VARCHAR(80)  NOT NULL,
    email          VARCHAR(150),
    phone          VARCHAR(30),
    qualification  VARCHAR(150),
    joining_date   DATE,
    department     VARCHAR(80),
    designation    VARCHAR(80),
    status         VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    profile_photo  VARCHAR(300),
    deleted        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     DATETIME(6)  NOT NULL,
    updated_at     DATETIME(6)  NOT NULL,
    CONSTRAINT uq_teacher_code UNIQUE (school_id, employee_code)
);
CREATE INDEX idx_teacher_name ON teachers (school_id, first_name, last_name);

CREATE TABLE parents (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id    BIGINT       NOT NULL,
    parent_code  VARCHAR(30)  NOT NULL,
    first_name   VARCHAR(80)  NOT NULL,
    last_name    VARCHAR(80)  NOT NULL,
    email        VARCHAR(150),
    phone        VARCHAR(30),
    occupation   VARCHAR(100),
    address      VARCHAR(300),
    status       VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    deleted      BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   DATETIME(6)  NOT NULL,
    updated_at   DATETIME(6)  NOT NULL,
    CONSTRAINT uq_parent_code UNIQUE (school_id, parent_code)
);
CREATE INDEX idx_parent_name  ON parents (school_id, first_name, last_name);
CREATE INDEX idx_parent_phone ON parents (phone);

CREATE TABLE student_parents (
    student_id  BIGINT      NOT NULL,
    parent_id   BIGINT      NOT NULL,
    relation    VARCHAR(30) NOT NULL DEFAULT 'GUARDIAN',
    PRIMARY KEY (student_id, parent_id),
    CONSTRAINT fk_sp_student FOREIGN KEY (student_id) REFERENCES students (id),
    CONSTRAINT fk_sp_parent  FOREIGN KEY (parent_id)  REFERENCES parents (id)
);
CREATE INDEX idx_sp_parent ON student_parents (parent_id);

CREATE TABLE teacher_subjects (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT      NOT NULL,
    teacher_id        BIGINT      NOT NULL,
    subject_id        BIGINT      NOT NULL,
    class_id          BIGINT      NOT NULL,
    section_id        BIGINT      NOT NULL,
    academic_year_id  BIGINT      NOT NULL,
    created_at        DATETIME(6) NOT NULL,
    updated_at        DATETIME(6) NOT NULL,
    CONSTRAINT uq_teacher_subject UNIQUE (teacher_id, subject_id, class_id, section_id, academic_year_id)
);
CREATE INDEX idx_ts_class_section ON teacher_subjects (class_id, section_id);

-- ---------------------------------------------------------------- timetable
CREATE TABLE timetables (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT      NOT NULL,
    academic_year_id  BIGINT      NOT NULL,
    class_id          BIGINT      NOT NULL,
    section_id        BIGINT      NOT NULL,
    subject_id        BIGINT      NOT NULL,
    teacher_id        BIGINT      NOT NULL,
    day_of_week       VARCHAR(12) NOT NULL,
    start_time        TIME        NOT NULL,
    end_time          TIME        NOT NULL,
    room_number       VARCHAR(20),
    created_at        DATETIME(6) NOT NULL,
    updated_at        DATETIME(6) NOT NULL
);
CREATE INDEX idx_tt_class_section ON timetables (class_id, section_id, day_of_week);
CREATE INDEX idx_tt_teacher       ON timetables (teacher_id, day_of_week);

-- ---------------------------------------------------------------- attendance
CREATE TABLE attendance (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id        BIGINT      NOT NULL,
    student_id       BIGINT      NOT NULL,
    class_id         BIGINT      NOT NULL,
    section_id       BIGINT      NOT NULL,
    attendance_date  DATE        NOT NULL,
    status           VARCHAR(12) NOT NULL,
    marked_by        BIGINT      NOT NULL,
    remarks          VARCHAR(200),
    created_at       DATETIME(6) NOT NULL,
    updated_at       DATETIME(6) NOT NULL,
    CONSTRAINT uq_attendance_student_date UNIQUE (student_id, attendance_date)
);
CREATE INDEX idx_attendance_student_date ON attendance (student_id, attendance_date);
CREATE INDEX idx_attendance_class_date   ON attendance (school_id, class_id, section_id, attendance_date);
CREATE INDEX idx_attendance_date         ON attendance (school_id, attendance_date);

-- ---------------------------------------------------------------- assignments
CREATE TABLE assignments (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id       BIGINT       NOT NULL,
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    subject_id      BIGINT       NOT NULL,
    class_id        BIGINT       NOT NULL,
    section_id      BIGINT       NOT NULL,
    teacher_id      BIGINT       NOT NULL,
    assigned_date   DATE         NOT NULL,
    due_date        DATE         NOT NULL,
    max_marks       INT          NOT NULL DEFAULT 100,
    attachment_url  VARCHAR(400),
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at      DATETIME(6)  NOT NULL,
    updated_at      DATETIME(6)  NOT NULL
);
CREATE INDEX idx_assignment_class_due_date ON assignments (class_id, section_id, due_date);
CREATE INDEX idx_assignment_teacher        ON assignments (teacher_id, due_date);

CREATE TABLE assignment_submissions (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id       BIGINT       NOT NULL,
    assignment_id   BIGINT       NOT NULL,
    student_id      BIGINT       NOT NULL,
    submitted_at    DATETIME(6),
    attachment_url  VARCHAR(400),
    remarks         VARCHAR(500),
    marks           DECIMAL(6,2),
    feedback        VARCHAR(500),
    status          VARCHAR(12)  NOT NULL DEFAULT 'SUBMITTED',
    created_at      DATETIME(6)  NOT NULL,
    updated_at      DATETIME(6)  NOT NULL,
    CONSTRAINT uq_submission UNIQUE (assignment_id, student_id),
    CONSTRAINT fk_sub_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id)
);
CREATE INDEX idx_submission_student ON assignment_submissions (student_id, status);

-- ---------------------------------------------------------------- exams
CREATE TABLE exams (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT       NOT NULL,
    academic_year_id  BIGINT       NOT NULL,
    name              VARCHAR(150) NOT NULL,
    start_date        DATE         NOT NULL,
    end_date          DATE         NOT NULL,
    status            VARCHAR(12)  NOT NULL DEFAULT 'DRAFT',   -- DRAFT | PUBLISHED
    created_at        DATETIME(6)  NOT NULL,
    updated_at        DATETIME(6)  NOT NULL
);

CREATE TABLE exam_schedules (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id   BIGINT      NOT NULL,
    exam_id     BIGINT      NOT NULL,
    class_id    BIGINT      NOT NULL,
    subject_id  BIGINT      NOT NULL,
    exam_date   DATE        NOT NULL,
    start_time  TIME,
    end_time    TIME,
    max_marks   INT         NOT NULL DEFAULT 100,
    pass_marks  INT         NOT NULL DEFAULT 35,
    created_at  DATETIME(6) NOT NULL,
    updated_at  DATETIME(6) NOT NULL,
    CONSTRAINT uq_exam_schedule UNIQUE (exam_id, class_id, subject_id),
    CONSTRAINT fk_es_exam FOREIGN KEY (exam_id) REFERENCES exams (id)
);
CREATE INDEX idx_exam_schedule_class ON exam_schedules (class_id, exam_date);

CREATE TABLE student_marks (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT       NOT NULL,
    exam_schedule_id  BIGINT       NOT NULL,
    student_id        BIGINT       NOT NULL,
    marks_obtained    DECIMAL(6,2),
    grade             VARCHAR(5),
    remarks           VARCHAR(300),
    status            VARCHAR(12)  NOT NULL DEFAULT 'DRAFT',   -- DRAFT | PUBLISHED
    entered_by        BIGINT,
    created_at        DATETIME(6)  NOT NULL,
    updated_at        DATETIME(6)  NOT NULL,
    CONSTRAINT uq_mark UNIQUE (exam_schedule_id, student_id),
    CONSTRAINT fk_mark_schedule FOREIGN KEY (exam_schedule_id) REFERENCES exam_schedules (id)
);
CREATE INDEX idx_marks_student ON student_marks (student_id, status);

CREATE TABLE grades (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id   BIGINT      NOT NULL,
    grade_name  VARCHAR(5)  NOT NULL,
    min_percent DECIMAL(5,2) NOT NULL,
    max_percent DECIMAL(5,2) NOT NULL,
    created_at  DATETIME(6) NOT NULL,
    updated_at  DATETIME(6) NOT NULL,
    CONSTRAINT uq_grade UNIQUE (school_id, grade_name)
);

-- ---------------------------------------------------------------- leave
CREATE TABLE leave_requests (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id       BIGINT       NOT NULL,
    user_id         BIGINT       NOT NULL,
    leave_type      VARCHAR(30)  NOT NULL,
    from_date       DATE         NOT NULL,
    to_date         DATE         NOT NULL,
    reason          VARCHAR(500) NOT NULL,
    attachment_url  VARCHAR(400),
    status          VARCHAR(12)  NOT NULL DEFAULT 'PENDING',
    approved_by     BIGINT,
    approved_at     DATETIME(6),
    remarks         VARCHAR(300),
    created_at      DATETIME(6)  NOT NULL,
    updated_at      DATETIME(6)  NOT NULL
);
CREATE INDEX idx_leave_user   ON leave_requests (user_id, status);
CREATE INDEX idx_leave_status ON leave_requests (school_id, status);

-- ---------------------------------------------------------------- fees
CREATE TABLE fee_structures (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT        NOT NULL,
    academic_year_id  BIGINT        NOT NULL,
    class_id          BIGINT        NOT NULL,
    name              VARCHAR(120)  NOT NULL,
    amount            DECIMAL(12,2) NOT NULL,
    due_date          DATE,
    created_at        DATETIME(6)   NOT NULL,
    updated_at        DATETIME(6)   NOT NULL
);
CREATE INDEX idx_fee_structure_class ON fee_structures (class_id);

CREATE TABLE fee_invoices (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id         BIGINT        NOT NULL,
    invoice_number    VARCHAR(30)   NOT NULL,
    student_id        BIGINT        NOT NULL,
    fee_structure_id  BIGINT        NOT NULL,
    description       VARCHAR(200),
    amount            DECIMAL(12,2) NOT NULL,
    paid_amount       DECIMAL(12,2) NOT NULL DEFAULT 0,
    due_date          DATE,
    status            VARCHAR(12)   NOT NULL DEFAULT 'PENDING',   -- PENDING | PARTIAL | PAID
    created_at        DATETIME(6)   NOT NULL,
    updated_at        DATETIME(6)   NOT NULL,
    CONSTRAINT uq_invoice_number UNIQUE (school_id, invoice_number),
    CONSTRAINT uq_invoice_student_structure UNIQUE (student_id, fee_structure_id)
);
CREATE INDEX idx_invoice_student_status ON fee_invoices (student_id, status);

-- A payment row doubles as the receipt (receipt_number is unique and printable).
CREATE TABLE fee_payments (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id       BIGINT        NOT NULL,
    invoice_id      BIGINT        NOT NULL,
    receipt_number  VARCHAR(30)   NOT NULL,
    amount          DECIMAL(12,2) NOT NULL,
    payment_mode    VARCHAR(20)   NOT NULL,
    reference       VARCHAR(100),
    paid_on         DATETIME(6)   NOT NULL,
    received_by     BIGINT,
    created_at      DATETIME(6)   NOT NULL,
    updated_at      DATETIME(6)   NOT NULL,
    CONSTRAINT uq_receipt UNIQUE (school_id, receipt_number),
    CONSTRAINT fk_payment_invoice FOREIGN KEY (invoice_id) REFERENCES fee_invoices (id)
);

-- ---------------------------------------------------------------- comms
CREATE TABLE announcements (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id        BIGINT       NOT NULL,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    target_audience  VARCHAR(12)  NOT NULL DEFAULT 'ALL',
    class_id         BIGINT,
    section_id       BIGINT,
    start_date       DATE         NOT NULL,
    end_date         DATE,
    attachment_url   VARCHAR(400),
    status           VARCHAR(12)  NOT NULL DEFAULT 'PUBLISHED',
    created_by       BIGINT       NOT NULL,
    created_at       DATETIME(6)  NOT NULL,
    updated_at       DATETIME(6)  NOT NULL
);
CREATE INDEX idx_announcement_active ON announcements (school_id, status, start_date);

CREATE TABLE events (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id        BIGINT       NOT NULL,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    event_date       DATE         NOT NULL,
    start_time       TIME,
    end_time         TIME,
    location         VARCHAR(150),
    target_audience  VARCHAR(12)  NOT NULL DEFAULT 'ALL',
    status           VARCHAR(12)  NOT NULL DEFAULT 'SCHEDULED',
    created_at       DATETIME(6)  NOT NULL,
    updated_at       DATETIME(6)  NOT NULL
);
CREATE INDEX idx_event_date ON events (school_id, event_date);

CREATE TABLE notifications (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id    BIGINT       NOT NULL,
    user_id      BIGINT       NOT NULL,
    title        VARCHAR(200) NOT NULL,
    message      VARCHAR(500) NOT NULL,
    type         VARCHAR(20)  NOT NULL,
    channel      VARCHAR(10)  NOT NULL DEFAULT 'IN_APP',
    status       VARCHAR(20)  NOT NULL DEFAULT 'SENT',
    read_status  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   DATETIME(6)  NOT NULL,
    updated_at   DATETIME(6)  NOT NULL
);
CREATE INDEX idx_notification_user_read ON notifications (user_id, read_status, created_at);

CREATE TABLE audit_logs (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    school_id    BIGINT       NOT NULL,
    user_id      BIGINT,
    action       VARCHAR(30)  NOT NULL,
    entity_type  VARCHAR(50),
    entity_id    VARCHAR(50),
    old_value    TEXT,
    new_value    TEXT,
    ip_address   VARCHAR(45),
    created_at   DATETIME(6)  NOT NULL,
    updated_at   DATETIME(6)  NOT NULL
);
CREATE INDEX idx_audit_school_created ON audit_logs (school_id, created_at);
CREATE INDEX idx_audit_entity         ON audit_logs (entity_type, entity_id);
