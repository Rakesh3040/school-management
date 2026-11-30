import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { BadgeComponent } from '../../shared/badge.component';
import { BarChartComponent, LineChartComponent } from '../../shared/charts.component';
import { IconComponent } from '../../shared/icon.component';
import { ProfilePhotoComponent } from '../../shared/profile-photo.component';
import { dayLabel, hm, inr } from '../../shared/format';

interface TeacherDashboardScope {
  classSections: { classId: number; className: string; sectionId: number; sectionName: string }[];
  subjects: { classId: number; sectionId: number; subjectName: string }[];
}

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, BadgeComponent, BarChartComponent, LineChartComponent, IconComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Welcome, {{ firstName() }}</h1>
          <p class="muted">{{ today | date: 'EEEE, d MMMM y' }}@if (d()?.studentName && auth.role() === 'PARENT') { · showing {{ d().studentName }} }</p>
        </div>
      </header>

      @if (loading()) { <p class="empty card" role="status">Loading your dashboard…</p> }
      @else if (loadError()) { <section class="card dashboard-error" role="alert"><p>{{ loadError() }}</p><button class="btn" type="button" (click)="reload()">Try again</button></section> }
      @else if (d(); as d) {
        @switch (auth.role()) {

          @case ('ADMIN') {
            <div class="grid c4">
              <div class="card stat"><app-icon class="stat-icon blue" name="users" [size]="20" /><span class="label">Total students</span><span class="value">{{ d.totalStudents | number }}</span><span class="hint">Enrolled learners</span></div>
              <div class="card stat"><app-icon class="stat-icon violet" name="briefcase" [size]="20" /><span class="label">Total teachers</span><span class="value">{{ d.totalTeachers | number }}</span><span class="hint">Teaching staff</span></div>
              <div class="card stat"><app-icon class="stat-icon amber" name="heart" [size]="20" /><span class="label">Total parents</span><span class="value">{{ d.totalParents | number }}</span><span class="hint">Connected families</span></div>
              <div class="card stat"><app-icon class="stat-icon teal" name="grid" [size]="20" /><span class="label">Total classes</span><span class="value">{{ d.totalClasses | number }}</span><span class="hint">Active class groups</span></div>
            </div>
            <div class="grid c4 gap-top">
              <div class="card stat"><app-icon class="stat-icon teal" name="sun" [size]="20" /><span class="label">Student attendance today</span>
                <span class="value">{{ d.attendanceTodayPercent === null ? '—' : d.attendanceTodayPercent + '%' }}</span>
                <span class="hint">{{ d.attendanceTodayPercent === null ? 'Not marked yet' : 'Present, late and half days' }}</span></div>
              <div class="card stat"><app-icon class="stat-icon amber" name="wallet" [size]="20" /><span class="label">Fees pending</span><span class="value">{{ inr(d.feeCollection.pending) }}</span><span class="hint">of {{ inr(d.feeCollection.billed) }} billed</span></div>
              <a class="card stat link" routerLink="/leave"><app-icon class="stat-icon blue" name="calendar" [size]="20" /><span class="label">Leave requests waiting</span><span class="value">{{ d.pendingLeaves }}</span><span class="hint">Review</span></a>
              <div class="card stat"><app-icon class="stat-icon violet" name="clipboard" [size]="20" /><span class="label">Assignments submitted (30 days)</span><span class="value">{{ d.assignmentCompletion?.submitted ?? 0 | number }}</span></div>
            </div>
            <div class="grid main-side gap-top">
              <section class="card"><div class="card-title"><h2>Attendance, last 7 days</h2></div>
                <app-line-chart [data]="trend()" label="Attendance trend" /></section>
              <section class="card"><div class="card-title"><h2>Recent announcements</h2><a routerLink="/announcements" class="small">All</a></div>
                <div class="list">@for (a of d.recentAnnouncements; track a.id) { <div class="list-item"><span>{{ a.title }}</span><span class="muted small">{{ a.startDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No announcements yet.</p> }</div></section>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Students per class</h2></div><app-bar-chart [data]="distribution()" label="Students per class" /></section>
              <section class="card"><div class="card-title"><h2>Upcoming exams</h2><a routerLink="/exams" class="small">All</a></div>
                <div class="list">@for (e of d.upcomingExams; track e.id) { <div class="list-item"><span>{{ e.subjectName }} · Class {{ e.className }}<br /><small class="muted">{{ e.examName }}</small></span><span class="muted small">{{ e.examDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No exams scheduled.</p> }</div></section>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Recent admissions</h2><a routerLink="/students" class="small">All students</a></div>
                <div class="list">@for (s of adminRecentAdmissions(); track s.id) { <a class="list-item list-link" [routerLink]="['/students', s.id]"><span>{{ s.name }}<br /><small class="muted">{{ s.admissionNumber }} · {{ s.className ?? 'Unassigned' }}</small></span></a> }
                  @empty { <p class="muted">{{ adminAdmissionsError() ?? 'No recent admissions.' }}</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Recent activity</h2><a routerLink="/audit-logs" class="small">Audit log</a></div>
                <div class="list">@for (a of adminRecentActivities(); track a.id) { <div class="list-item"><span>{{ a.action }} · {{ a.entityType }} #{{ a.entityId }}<br /><small class="muted">User {{ a.userId }}</small></span><span class="muted small">{{ a.createdAt | date: 'd MMM, h:mm a' }}</span></div> }
                  @empty { <p class="muted">{{ adminActivityError() ?? 'No recent activity.' }}</p> }</div></section>
            </div>
          }

          @case ('TEACHER') {
            @if (teacherProfile(); as teacher) {
              <section class="card teacher-profile">
                <app-profile-photo resourcePath="/teachers" [recordId]="teacher.id" [hasPhoto]="teacher.hasPhoto" [name]="teacher.name" [diameter]="64" />
                <div><h2>{{ teacher.name }}</h2><p class="muted">{{ teacher.designation ?? 'Teacher' }} · {{ teacher.department ?? 'School staff' }}</p>
                  <p class="small muted">{{ teacher.employeeCode }}{{ teacher.email ? ' · ' + teacher.email : '' }}</p></div>
              </section>
            }
            <div class="grid c4">
              <div class="card stat"><app-icon class="stat-icon blue" name="calendar" [size]="20" /><span class="label">Today's classes</span><span class="value">{{ d.todaysClasses }}</span></div>
              <div class="card stat"><app-icon class="stat-icon violet" name="layers" [size]="20" /><span class="label">Assigned class sections</span><span class="value">{{ teacherScope().length }}</span></div>
              <div class="card stat"><app-icon class="stat-icon teal" name="users" [size]="20" /><span class="label">Students assigned</span><span class="value">{{ teacherStudentCount() ?? '—' }}</span></div>
              <a class="card stat link" routerLink="/attendance"><app-icon class="stat-icon amber" name="check" [size]="20" /><span class="label">Attendance pending</span><span class="value">{{ d.attendancePending }}</span><span class="hint">Classes not marked today</span></a>
              <a class="card stat link" routerLink="/assignments"><app-icon class="stat-icon blue" name="edit" [size]="20" /><span class="label">Assignments to grade</span><span class="value">{{ d.assignmentsToGrade }}</span></a>
              <a class="card stat link" routerLink="/leave"><app-icon class="stat-icon violet" name="calendar" [size]="20" /><span class="label">Leave requests</span><span class="value">{{ d.pendingLeaves }}</span></a>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Today's timetable</h2><a routerLink="/timetable" class="small">Full week</a></div>
                <div class="list">@for (t of d.todaysTimetable; track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}<br /><small class="muted">Class {{ t.className }}-{{ t.sectionName }}@if (t.roomNumber) { · Room {{ t.roomNumber }} }</small></span></div> } @empty { <p class="muted">No classes today.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Upcoming exams</h2></div>
                <div class="list">@for (e of d.upcomingExams; track e.id) { <div class="list-item"><span>{{ e.subjectName }} · Class {{ e.className }}</span><span class="muted small">{{ e.examDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No exams scheduled.</p> }</div></section>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Assigned classes</h2></div>
                <div class="list">@for (scope of teacherScope(); track scope.classId + '-' + scope.sectionId) { <div class="list-item"><span>{{ scope.className }} · {{ scope.sectionName }}</span><span class="muted small">{{ teacherSubjects(scope.classId, scope.sectionId) }}</span></div> }
                  @empty { <p class="muted">{{ teacherScopeError() ?? 'No class sections assigned.' }}</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Recent activity</h2><a routerLink="/notifications" class="small">Notifications</a></div>
                <div class="list">@for (n of teacherActivity(); track n.id) { <div class="list-item"><span>{{ n.title }}<br /><small class="muted">{{ n.message }}</small></span><span class="muted small">{{ n.createdAt | date: 'd MMM' }}</span></div> }
                  @empty { <p class="muted">{{ teacherActivityError() ?? 'No recent activity.' }}</p> }</div></section>
            </div>
          }

          @case ('PARENT') {
            @if (d.studentProfile; as child) {
              <section class="card profile-summary">
                <app-profile-photo resourcePath="/students" [recordId]="child.id" [hasPhoto]="child.hasPhoto" [name]="child.name" [diameter]="64" />
                <div><h2>{{ child.name }}</h2><p class="muted">Admission {{ child.admissionNumber }} · {{ child.className ?? 'Class unassigned' }}{{ child.sectionName ? ' · ' + child.sectionName : '' }}</p>
                  <p class="small muted">Child profile · use the selector in the top bar to switch children</p></div>
              </section>
            }
            <div class="grid c4">
              <a class="card stat link" routerLink="/attendance"><app-icon class="stat-icon teal" name="chart" [size]="20" /><span class="label">Attendance this month</span><span class="value">{{ d.attendancePercent === null ? '—' : d.attendancePercent + '%' }}</span></a>
              <a class="card stat link" routerLink="/assignments"><app-icon class="stat-icon blue" name="book" [size]="20" /><span class="label">Assignments pending</span><span class="value">{{ d.pendingAssignments.length }}</span></a>
              <div class="card stat"><app-icon class="stat-icon violet" name="award" [size]="20" /><span class="label">Next exam</span><span class="value small-value">{{ d.upcomingExams[0] ? d.upcomingExams[0].subjectName : '—' }}</span><span class="hint">{{ d.upcomingExams[0] ? (d.upcomingExams[0].examDate | date: 'd MMM') : 'Nothing scheduled' }}</span></div>
              <a class="card stat link" routerLink="/fees"><app-icon class="stat-icon amber" name="wallet" [size]="20" /><span class="label">Fees pending</span><span class="value">{{ inr(d.pendingFees) }}</span></a>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Today's timetable</h2><a routerLink="/timetable" class="small">Full week</a></div>
                <div class="list">@for (t of d.todaysTimetable; track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}</span><span class="muted small">{{ t.teacherName }}</span></div> } @empty { <p class="muted">No classes today.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Due soon</h2><a routerLink="/assignments" class="small">All</a></div>
                <div class="list">@for (a of d.pendingAssignments; track a.id) { <div class="list-item"><span>{{ a.title }}<br /><small class="muted">{{ a.subject }}</small></span><span class="muted small">{{ a.dueDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No assignments due.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Recent results</h2><a routerLink="/results" class="small">All results</a></div>
                <div class="list">@for (m of d.recentMarks; track m.id) { <div class="list-item"><span>{{ m.subjectName }}<br /><small class="muted">{{ m.examName }}</small></span><span><strong>{{ m.marksObtained }}</strong>/{{ m.maxMarks }} <app-badge [value]="m.grade" /></span></div> } @empty { <p class="muted">No published results yet.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Announcements and events</h2><a routerLink="/announcements" class="small">All</a></div>
                <div class="list">@for (e of d.upcomingEvents; track e.id) { <div class="list-item"><span>{{ e.title }}<br /><small class="muted">{{ e.location }}</small></span><span class="muted small">{{ e.eventDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No upcoming school events.</p> }</div></section>
            </div>
          }

          @default {
            @if (d.studentProfile; as student) {
              <section class="card profile-summary">
                <app-profile-photo resourcePath="/students" [recordId]="student.id" [hasPhoto]="student.hasPhoto" [name]="student.name" [diameter]="64" />
                <div><h2>{{ student.name }}</h2><p class="muted">Admission {{ student.admissionNumber }} · {{ student.className ?? 'Class unassigned' }}{{ student.sectionName ? ' · ' + student.sectionName : '' }}</p>
                  <p class="small muted">My student profile</p></div>
              </section>
            }
            <div class="grid c4">
              <a class="card stat link" routerLink="/attendance"><app-icon class="stat-icon teal" name="chart" [size]="20" /><span class="label">Attendance this month</span><span class="value">{{ d.attendancePercent === null ? '—' : d.attendancePercent + '%' }}</span></a>
              <a class="card stat link" routerLink="/assignments"><app-icon class="stat-icon blue" name="book" [size]="20" /><span class="label">Assignments pending</span><span class="value">{{ d.pendingAssignments.length }}</span></a>
              <div class="card stat"><app-icon class="stat-icon violet" name="award" [size]="20" /><span class="label">Next exam</span><span class="value small-value">{{ d.upcomingExams[0] ? d.upcomingExams[0].subjectName : '—' }}</span><span class="hint">{{ d.upcomingExams[0] ? (d.upcomingExams[0].examDate | date: 'd MMM') : 'Nothing scheduled' }}</span></div>
              <a class="card stat link" routerLink="/fees"><app-icon class="stat-icon amber" name="wallet" [size]="20" /><span class="label">Fees pending</span><span class="value">{{ inr(d.pendingFees) }}</span></a>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Today's timetable</h2><a routerLink="/timetable" class="small">Full week</a></div>
                <div class="list">@for (t of d.todaysTimetable; track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}</span><span class="muted small">{{ t.teacherName }}</span></div> } @empty { <p class="muted">No classes today.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Due soon</h2><a routerLink="/assignments" class="small">All</a></div>
                <div class="list">@for (a of d.pendingAssignments; track a.id) { <div class="list-item"><span>{{ a.title }}<br /><small class="muted">{{ a.subject }}</small></span><span class="muted small">{{ a.dueDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">You are all caught up.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Recent marks</h2><a routerLink="/results" class="small">All results</a></div>
                <div class="list">@for (m of d.recentMarks; track m.id) { <div class="list-item"><span>{{ m.subjectName }}<br /><small class="muted">{{ m.examName }}</small></span><span><strong>{{ m.marksObtained }}</strong>/{{ m.maxMarks }} <app-badge [value]="m.grade" /></span></div> } @empty { <p class="muted">No published results yet.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Upcoming events</h2><a routerLink="/events" class="small">All</a></div>
                <div class="list">@for (e of d.upcomingEvents; track e.id) { <div class="list-item"><span>{{ e.title }}<br /><small class="muted">{{ e.location }}</small></span><span class="muted small">{{ e.eventDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No upcoming events.</p> }</div></section>
            </div>
          }
        }
      }
    </div>`,
  styles: [`
    .gap-top { margin-top: 16px; }
    a.link { text-decoration: none; color: inherit; }
    a.link:hover { border-color: #B7CBE0; box-shadow: var(--shadow-raised); transform: translateY(-2px); }
    .stat { transition: border-color .16s ease, box-shadow .16s ease, transform .16s ease; }
    .stat-icon { position: absolute; top: 17px; right: 17px; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px; }
    .stat-icon.blue { color: #2563EB; background: #EFF6FF; }
    .stat-icon.teal { color: #0F766E; background: #F0FDFA; }
    .stat-icon.violet { color: #7C3AED; background: #F5F3FF; }
    .stat-icon.amber { color: #B45309; background: #FFFBEB; }
    .teacher-profile, .profile-summary { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
    .teacher-profile h2, .profile-summary h2 { margin-bottom: 4px; }
    .teacher-profile .small, .profile-summary .small { margin-top: 3px; }
    .dashboard-error { display: flex; align-items: center; justify-content: space-between; gap: 16px; color: var(--danger); }
    .small-value { font-size: 1.3rem !important; }
    @media (max-width: 520px) { .teacher-profile, .profile-summary { align-items: flex-start; } .dashboard-error { align-items: flex-start; flex-direction: column; } }
  `],
})
export class DashboardComponent {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  private kids = inject(ChildrenService);

  readonly today = new Date();
  readonly d = signal<any | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly adminRecentAdmissions = signal<any[]>([]);
  readonly adminRecentActivities = signal<any[]>([]);
  readonly adminAdmissionsError = signal<string | null>(null);
  readonly adminActivityError = signal<string | null>(null);
  readonly teacherProfile = signal<any | null>(null);
  readonly teacherScope = signal<TeacherDashboardScope['classSections']>([]);
  readonly teacherSubjectList = signal<TeacherDashboardScope['subjects']>([]);
  readonly teacherStudentCount = signal<number | null>(null);
  readonly teacherActivity = signal<any[]>([]);
  readonly teacherScopeError = signal<string | null>(null);
  readonly teacherActivityError = signal<string | null>(null);
  readonly hm = hm;
  readonly inr = inr;
  readonly firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);
  readonly trend = computed(() => (this.d()?.attendanceTrend ?? []).map((p: any) => ({ label: dayLabel(new Date(p.date + 'T00:00').toLocaleDateString('en', { weekday: 'long' }).toUpperCase()).slice(0, 3), value: p.percent })));
  readonly distribution = computed(() => (this.d()?.studentDistribution ?? []).map((p: any) => ({ label: p.name, value: Number(p.students) })));

  constructor() {
    this.loadSupplementalData();
    effect(() => {
      const parent = this.auth.role() === 'PARENT';
      const child = this.kids.selectedId();
      if (parent && child === null) return;            // wait for the child list
      untracked(() => this.load(parent ? child : null));
    });
  }

  teacherSubjects(classId: number, sectionId: number): string {
    return this.teacherSubjectList().filter(s => s.classId === classId && s.sectionId === sectionId)
      .map(s => s.subjectName).join(', ') || 'No subjects listed';
  }

  reload() {
    const parent = this.auth.role() === 'PARENT';
    this.load(parent ? this.kids.selectedId() : null);
  }

  private load(studentId: number | null) {
    this.loading.set(true);
    this.loadError.set(null);
    this.d.set(null);
    this.api.get<any>('/dashboard', { studentId }).subscribe({
      next: r => { this.d.set(r); this.loading.set(false); },
      error: e => { this.loadError.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  private loadSupplementalData() {
    if (this.auth.has('ADMIN')) {
      this.api.page<any>('/students', { page: 0, size: 5, sort: 'createdAt,desc' }).subscribe({
        next: p => this.adminRecentAdmissions.set(p.content),
        error: e => this.adminAdmissionsError.set(errorMessage(e)),
      });
      this.api.page<any>('/audit-logs', { page: 0, size: 5, sort: 'createdAt,desc' }).subscribe({
        next: p => this.adminRecentActivities.set(p.content),
        error: e => this.adminActivityError.set(errorMessage(e)),
      });
    } else if (this.auth.has('TEACHER')) {
      this.api.get<any>('/teachers/me').subscribe({
        next: profile => this.teacherProfile.set(profile),
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.get<TeacherDashboardScope>('/teachers/me/scope').subscribe({
        next: scope => { this.teacherScope.set(scope.classSections); this.teacherSubjectList.set(scope.subjects); },
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.page<any>('/students', { page: 0, size: 1 }).subscribe({
        next: p => this.teacherStudentCount.set(p.totalElements),
        error: e => this.teacherScopeError.set(errorMessage(e)),
      });
      this.api.page<any>('/notifications', { page: 0, size: 5 }).subscribe({
        next: p => this.teacherActivity.set(p.content),
        error: e => this.teacherActivityError.set(errorMessage(e)),
      });
    }
  }
}
