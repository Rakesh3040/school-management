import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { CrudConfig } from './shared/crud.types';
import * as C from './features/crud-configs';

const crud = (path: string, config: CrudConfig, roles: ('ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT')[]) => ({
  path, canActivate: [roleGuard], data: { config, roles },
  loadComponent: () => import('./shared/crud-page.component').then(m => m.CrudPageComponent),
});

const ALL = ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] as const;

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/shell/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },

      // people & academic structure (config-driven list/edit screens)
      crud('students', C.STUDENTS, ['ADMIN', 'TEACHER']),
      { path: 'students/import', canActivate: [roleGuard], data: { roles: ['ADMIN'] }, loadComponent: () => import('./features/students/student-import.component').then(m => m.StudentImportComponent) },
      { path: 'students/:id', canActivate: [roleGuard], data: { roles: ['ADMIN', 'TEACHER'] }, loadComponent: () => import('./features/students/student-detail.component').then(m => m.StudentDetailComponent) },
      crud('teachers', C.TEACHERS, ['ADMIN']),
      { path: 'teachers/:id', canActivate: [roleGuard], data: { roles: ['ADMIN'] }, loadComponent: () => import('./features/teachers/teacher-detail.component').then(m => m.TeacherDetailComponent) },
      crud('parents', C.PARENTS, ['ADMIN']),
      crud('classes', C.CLASSES, ['ADMIN']),
      crud('sections', C.SECTIONS, ['ADMIN']),
      crud('subjects', C.SUBJECTS, ['ADMIN']),
      crud('academic-years', C.YEARS, ['ADMIN']),
      crud('teacher-assignments', C.TEACHER_ASSIGNMENTS, ['ADMIN']),

      // daily operations
      { path: 'timetable', loadComponent: () => import('./features/timetable/timetable.component').then(m => m.TimetableComponent) },
      { path: 'attendance', loadComponent: () => import('./features/attendance/attendance.component').then(m => m.AttendanceComponent) },
      { path: 'teacher-attendance', canActivate: [roleGuard], data: { roles: ['ADMIN', 'TEACHER'] }, loadComponent: () => import('./features/teacher-attendance/teacher-attendance.component').then(m => m.TeacherAttendanceComponent) },
      { path: 'assignments', loadComponent: () => import('./features/assignments/assignments.component').then(m => m.AssignmentsComponent) },
      { path: 'assignments/:id', canActivate: [roleGuard], data: { roles: ['ADMIN', 'TEACHER'] }, loadComponent: () => import('./features/assignments/assignment-detail.component').then(m => m.AssignmentDetailComponent) },

      // exams
      crud('exams', C.EXAMS, [...ALL]),
      { path: 'exams/:id', loadComponent: () => import('./features/exams/exam-detail.component').then(m => m.ExamDetailComponent) },
      { path: 'exam-schedules/:id/marks', canActivate: [roleGuard], data: { roles: ['ADMIN', 'TEACHER'] }, loadComponent: () => import('./features/exams/marks-entry.component').then(m => m.MarksEntryComponent) },
      { path: 'results', canActivate: [roleGuard], data: { roles: ['STUDENT', 'PARENT'] }, loadComponent: () => import('./features/exams/results.component').then(m => m.ResultsComponent) },
      { path: 'grades', canActivate: [roleGuard], data: { roles: ['ADMIN'] }, loadComponent: () => import('./features/exams/grades.component').then(m => m.GradesComponent) },

      // money, leave, communication
      { path: 'fees', canActivate: [roleGuard], data: { roles: ['ADMIN', 'STUDENT', 'PARENT'] }, loadComponent: () => import('./features/fees/fees.component').then(m => m.FeesComponent) },
      crud('fee-structures', C.FEE_STRUCTURES, ['ADMIN']),
      { path: 'leave', loadComponent: () => import('./features/leave/leave.component').then(m => m.LeaveComponent) },
      crud('announcements', C.ANNOUNCEMENTS, [...ALL]),
      crud('events', C.EVENTS, [...ALL]),
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent) },

      // administration
      { path: 'reports', canActivate: [roleGuard], data: { roles: ['ADMIN'] }, loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent) },
      { path: 'school', canActivate: [roleGuard], data: { roles: ['ADMIN'] }, loadComponent: () => import('./features/school/school.component').then(m => m.SchoolComponent) },
      crud('audit-logs', C.AUDIT_LOGS, ['ADMIN']),
    ],
  },
  { path: '**', redirectTo: '' },
];
