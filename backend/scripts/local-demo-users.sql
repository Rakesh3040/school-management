-- Optional local-only login bootstrap. For the complete dataset, use the backend local profile instead.
-- Run after Flyway has created the schema in schoola_local.
-- Passwords use the application's BCryptPasswordEncoder with strength 11.
USE school_master;

START TRANSACTION;

INSERT INTO schools (code, name, address, created_at, updated_at)
SELECT 'LOCAL_DEV', 'Local Development School', '', NOW(6), NOW(6)
WHERE NOT EXISTS (
    SELECT 1 FROM schools WHERE code = 'LOCAL_DEV'
);

SET @school_id = (
    SELECT id FROM schools WHERE code = 'LOCAL_DEV' LIMIT 1
);

INSERT INTO users (
    school_id, username, password_hash, full_name, role, profile_id,
    status, failed_attempts, locked_until, created_at, updated_at
)
VALUES
    (@school_id, 'admin',
     '$2a$11$wY5x26ZY6bvLcl4OZiJqn.m79zJe6fylFLB5KraI2ouvsM9LwdUsO',
     'School Administrator', 'ADMIN', NULL, 'ACTIVE', 0, NULL, NOW(6), NOW(6)),
    (@school_id, 't001',
     '$2a$11$mO2eVBe4JHGIzMU/e9vp6OOK5.L5S4hGXHZQPhxRH1h2EDd9iGGxG',
     'Demo Teacher', 'TEACHER',
     (SELECT id FROM teachers WHERE school_id = @school_id AND employee_code = 'T001' LIMIT 1),
     'ACTIVE', 0, NULL, NOW(6), NOW(6)),
    (@school_id, 'p1001',
     '$2a$11$mO2eVBe4JHGIzMU/e9vp6OOK5.L5S4hGXHZQPhxRH1h2EDd9iGGxG',
     'Demo Parent', 'PARENT',
     (SELECT id FROM parents WHERE school_id = @school_id AND parent_code = 'P1001' LIMIT 1),
     'ACTIVE', 0, NULL, NOW(6), NOW(6)),
    (@school_id, 'adm1001',
     '$2a$11$mO2eVBe4JHGIzMU/e9vp6OOK5.L5S4hGXHZQPhxRH1h2EDd9iGGxG',
     'Demo Student', 'STUDENT',
     (SELECT id FROM students WHERE school_id = @school_id AND admission_number = 'ADM1001' LIMIT 1),
     'ACTIVE', 0, NULL, NOW(6), NOW(6))
AS incoming
ON DUPLICATE KEY UPDATE
    school_id = incoming.school_id,
    password_hash = incoming.password_hash,
    full_name = incoming.full_name,
    role = incoming.role,
    profile_id = incoming.profile_id,
    status = incoming.status,
    failed_attempts = 0,
    locked_until = NULL,
    updated_at = NOW(6);

COMMIT;
