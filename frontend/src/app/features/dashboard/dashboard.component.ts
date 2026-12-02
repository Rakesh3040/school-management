import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';
import { ParentDashboardComponent } from './parent-dashboard/parent-dashboard.component';
import { StudentDashboardComponent } from './student-dashboard/student-dashboard.component';
import { TeacherDashboardComponent } from './teacher-dashboard/teacher-dashboard.component';
import {
  DashboardActivity,
  DashboardData,
  DashboardStudentAdmission,
  TeacherDashboardProfile,
  TeacherDashboardScope,
} from './dashboard.types';

interface TeacherAttendanceSummary {
  present: number;
  late: number;
  absent: number;
  missingOut: number;
  pendingCorrections: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    DatePipe,
    AdminDashboardComponent,
    TeacherDashboardComponent,
    ParentDashboardComponent,
    StudentDashboardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  private kids = inject(ChildrenService);

  readonly today = new Date();
  readonly d = signal<DashboardData | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly pageSize = 5;

  readonly adminRecentAdmissions = signal<DashboardStudentAdmission[]>([]);
  readonly adminRecentActivities = signal<DashboardActivity[]>([]);
  readonly adminAdmissionsError = signal<string | null>(null);
  readonly adminActivityError = signal<string | null>(null);
  readonly adminAdmissionsPage = signal(0);
  readonly adminAdmissionsTotalPages = signal(0);
  readonly adminActivityPage = signal(0);
  readonly adminActivityTotalPages = signal(0);
  readonly adminTeacherAttendance = signal<TeacherAttendanceSummary | null>(null);
  readonly adminTeacherAttendanceError = signal<string | null>(null);

  readonly teacherProfile = signal<TeacherDashboardProfile | null>(null);
  readonly teacherScope = signal<TeacherDashboardScope['classSections']>([]);
  readonly teacherSubjectList = signal<TeacherDashboardScope['subjects']>([]);
  readonly teacherStudentCount = signal<number | null>(null);
  readonly teacherActivity = signal<{ id: number; title: string; message: string; createdAt: string }[]>([]);
  readonly teacherScopeError = signal<string | null>(null);
  readonly teacherActivityError = signal<string | null>(null);

  readonly firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);

  constructor() {
    this.loadSupplementalData();
    effect(() => {
      const parent = this.auth.role() === 'PARENT';
      const child = this.kids.selectedId();
      if (parent && child === null) return;
      untracked(() => this.load(parent ? child : null));
    });
  }

  reload() {
    const parent = this.auth.role() === 'PARENT';
    this.load(parent ? this.kids.selectedId() : null);
  }

  changeAdmissionPage(page: number) {
    this.loadAdminAdmissions(page);
  }

  changeActivityPage(page: number) {
    this.loadAdminActivity(page);
  }

  private load(studentId: number | null) {
    this.loading.set(true);
    this.loadError.set(null);
    this.d.set(null);
    this.api.get<DashboardData>('/dashboard', { studentId }).subscribe({
      next: r => {
        this.d.set(r);
        this.loading.set(false);
      },
      error: e => {
        this.loadError.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  private loadSupplementalData() {
    if (this.auth.has('ADMIN')) {
      this.loadAdminAdmissions(0);
      this.loadAdminActivity(0);
      this.api.get<TeacherAttendanceSummary>('/teacher-attendance/admin/summary').subscribe({
        next: summary => this.adminTeacherAttendance.set(summary),
        error: error => this.adminTeacherAttendanceError.set(errorMessage(error)),
      });
    } else if (this.auth.has('TEACHER')) {
      this.api.get<TeacherDashboardProfile>('/teachers/me').subscribe({
        next: profile => this.teacherProfile.set(profile),
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.get<TeacherDashboardScope>('/teachers/me/scope').subscribe({
        next: scope => {
          this.teacherScope.set(scope.classSections);
          this.teacherSubjectList.set(scope.subjects);
        },
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.page<{ id: number }>('/students', { page: 0, size: 1 }).subscribe({
        next: p => this.teacherStudentCount.set(p.totalElements),
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.page<{ id: number; title: string; message: string; createdAt: string }>('/notifications', { page: 0, size: 5 }).subscribe({
        next: p => this.teacherActivity.set(p.content),
        error: e => this.teacherActivityError.set(errorMessage(e)),
      });
    }
  }

  private loadAdminAdmissions(page: number) {
    this.api.page<DashboardStudentAdmission>('/students', { page, size: this.pageSize, sort: 'createdAt,desc' }).subscribe({
      next: p => {
        this.adminRecentAdmissions.set(p.content);
        this.adminAdmissionsPage.set(page);
        this.adminAdmissionsTotalPages.set(p.totalPages ?? 0);
      },
      error: e => this.adminAdmissionsError.set(errorMessage(e)),
    });
  }

  private loadAdminActivity(page: number) {
    this.api.page<DashboardActivity>('/audit-logs', { page, size: this.pageSize, sort: 'createdAt,desc' }).subscribe({
      next: p => {
        this.adminRecentActivities.set(p.content);
        this.adminActivityPage.set(page);
        this.adminActivityTotalPages.set(p.totalPages ?? 0);
      },
      error: e => this.adminActivityError.set(errorMessage(e)),
    });
  }
}
