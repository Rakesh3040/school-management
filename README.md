# School Management System

Spring Boot 3 (Java 21) REST API + Angular web app + MySQL 8. Roles: **Admin, Teacher, Student, Parent**.
Light-navy responsive UI (sidebar on desktop, drawer on tablet, bottom navigation on phones).

## Run it

**Docker (easiest)**
```bash
cp .env.example .env          # set JWT_SECRET (64+ random chars)
docker compose up --build
# open http://localhost:8081
```

**Without Docker**
```bash
# 1) MySQL 8 with an empty database named school_mgmt  (user/password via DB_USERNAME / DB_PASSWORD)
# 2) API  (Java 21, Maven)
cd backend && mvn spring-boot:run          # http://localhost:8080  (Swagger: /swagger-ui)
# 3) Web  (Node 22)
cd frontend && npm install && npm start    # http://localhost:4200  (proxies /api to :8080)
```

**Local tenant demo data**
For local MySQL, configure `DB_USERNAME` and `DB_PASSWORD`, ensure the local master database has a
`schoola.com` tenant row pointing to the migrated `schoola_local` database, then start the API with:
```bash
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=local
```
The `local` profile connects to `localhost` and seeds 20 students, 12 teachers, 18 parents, 10 exams,
10 fee structures, invoices, classes, subjects, attendance, assignments, and related demo records if
`schoola_local` has not already been seeded. Demo logins are listed below.

For other profiles, the demo seeder runs only when a tenant context is active and
`SEED_DEMO_DATA` is enabled. Set `SEED_DEMO_DATA=false` for real use (then create the first school
and admin by SQL/your own seeder).

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@123` |
| Teacher | `t001` … `t012` | `Welcome@123` |
| Student | `adm1001` … | `Welcome@123` |
| Parent | `p1001` … | `Welcome@123` |

## What is built

| Area | Backend (`/api/v1`) | Angular |
|---|---|---|
| Auth | login, refresh-token **rotation + reuse detection**, logout, lockout after 5 failures, BCrypt | login, silent refresh, role guards |
| Students | server-side search / filter / sort / paging (max 100), CRUD, soft delete, parent links, **bulk CSV import with dry-run validation** | list, detail, import wizard |
| Teachers, Parents | CRUD + paging, login accounts created automatically | list/edit |
| Academic | years, classes, sections, subjects (cached option lists), teacher ↔ subject/class/section mapping, class teacher | list/edit |
| Timetable | class / teacher / student views, overlap detection | weekly grid, admin editor |
| Attendance | whole-class marking, edit window for teachers, absent alerts to parents, monthly summary | mark screen (touch friendly), student/parent month view |
| Assignments | create, submit (late detection), grade, return | list, submit, grading page |
| Exams | exams, schedules, marks (draft → publish), configurable grades, results | schedule, marks entry, results |
| Leave | apply / cancel / approve / reject (class teacher or admin) | tabs per role |
| Fees | structures, bulk invoice generation, payments with row locking, receipts | invoices, pay, receipt print |
| Communication | announcements (audience targeting), events, notifications (async, after commit) | lists, bell with unread count |
| Admin | dashboard, reports (+CSV), audit log, school profile | all screens |
| Platform | Flyway schema, RBAC + **object-level checks**, tenant (`school_id`) on every table, correlation id, OpenAPI, Actuator/Prometheus, Docker, CI | OnPush, lazy routes, debounced search |

### Authorization model (enforced on the server, never only in Angular)
* **Parent** → only children linked in `student_parents`; a changed `studentId` returns 403.
* **Student** → always resolved to themselves, the id in the request is ignored.
* **Teacher** → only class/sections in `teacher_subjects` or where they are class teacher.
* Every query is filtered by the `school_id` in the JWT.

## Known gaps (be aware before going live)
* **Not compiled here.** The sandbox had no Maven Central access, so the Java code was syntax-checked but not built or run.
  Run `mvn verify` first. The Angular app **was** built (dev and production).
* If Hibernate `ddl-auto: validate` rejects a column type on your MySQL version, fix the entity/column; do not switch to `update`.
* Bulk import accepts **CSV** (Excel → *Save as CSV UTF-8*); `.xlsx` needs Apache POI. Imported students get no login until *Create login* is used (hashing thousands of passwords is slow).
* Notifications are delivered in-process after commit (`@Async`). `NotificationPublisher` is the seam for Kafka/Email/SMS/WhatsApp; retries, templates and delivery webhooks are not implemented.
* Files are stored on local disk behind `FileStorage` (swap in an S3 implementation). No metadata table or malware scan.
* Reports run synchronously (database aggregates). Background report jobs → S3 are not implemented.
* One role per user (`users.role`) instead of `roles`/`user_roles` tables; a payment row doubles as the receipt.
* Refresh token is kept in `sessionStorage`; move it to an HttpOnly cookie before production (noted in `auth.service.ts`).
* Redis, Kafka, rate limiting, tests beyond one unit test, and password reset are not included.
* Default password for created accounts is `Welcome@123` (`app.default-password`) - change it and force a reset flow.
