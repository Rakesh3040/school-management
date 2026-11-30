import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { BadgeComponent } from '../../shared/badge.component';
import { BarChartComponent, LineChartComponent } from '../../shared/charts.component';
import { dayLabel, hm, inr } from '../../shared/format';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, BadgeComponent, BarChartComponent, LineChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Welcome, {{ firstName() }}</h1>
          <p class="muted">{{ today | date: 'EEEE, d MMMM y' }}@if (d()?.studentName && auth.role() === 'PARENT') { · showing {{ d().studentName }} }</p>
        </div>
      </header>

      @if (loading()) { <p class="empty">Loading your dashboard…</p> }
      @else if (d(); as d) {
        @switch (auth.role()) {

          @case ('ADMIN') {
            <div class="grid c4">
              <div class="card stat"><span class="label">Total students</span><span class="value">{{ d.totalStudents | number }}</span></div>
              <div class="card stat"><span class="label">Total teachers</span><span class="value">{{ d.totalTeachers | number }}</span></div>
              <div class="card stat"><span class="label">Total parents</span><span class="value">{{ d.totalParents | number }}</span></div>
              <div class="card stat"><span class="label">Total classes</span><span class="value">{{ d.totalClasses | number }}</span></div>
            </div>
            <div class="grid c4 gap-top">
              <div class="card stat"><span class="label">Student attendance today</span>
                <span class="value">{{ d.attendanceTodayPercent === null ? '—' : d.attendanceTodayPercent + '%' }}</span>
                <span class="hint">{{ d.attendanceTodayPercent === null ? 'Not marked yet' : 'Present, late and half days' }}</span></div>
              <div class="card stat"><span class="label">Fees pending</span><span class="value">{{ inr(d.feeCollection.pending) }}</span><span class="hint">of {{ inr(d.feeCollection.billed) }} billed</span></div>
              <a class="card stat link" routerLink="/leave"><span class="label">Leave requests waiting</span><span class="value">{{ d.pendingLeaves }}</span><span class="hint">Review</span></a>
              <div class="card stat"><span class="label">Assignments submitted (30 days)</span><span class="value">{{ d.assignmentCompletion?.submitted ?? 0 | number }}</span></div>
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
          }

          @case ('TEACHER') {
            <div class="grid c4">
              <div class="card stat"><span class="label">Today's classes</span><span class="value">{{ d.todaysClasses }}</span></div>
              <a class="card stat link" routerLink="/attendance"><span class="label">Attendance pending</span><span class="value">{{ d.attendancePending }}</span><span class="hint">Classes not marked today</span></a>
              <a class="card stat link" routerLink="/assignments"><span class="label">Assignments to grade</span><span class="value">{{ d.assignmentsToGrade }}</span></a>
              <a class="card stat link" routerLink="/leave"><span class="label">Leave requests</span><span class="value">{{ d.pendingLeaves }}</span></a>
            </div>
            <div class="grid c2 gap-top">
              <section class="card"><div class="card-title"><h2>Today's timetable</h2><a routerLink="/timetable" class="small">Full week</a></div>
                <div class="list">@for (t of d.todaysTimetable; track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}<br /><small class="muted">Class {{ t.className }}-{{ t.sectionName }}@if (t.roomNumber) { · Room {{ t.roomNumber }} }</small></span></div> } @empty { <p class="muted">No classes today.</p> }</div></section>
              <section class="card"><div class="card-title"><h2>Upcoming exams</h2></div>
                <div class="list">@for (e of d.upcomingExams; track e.id) { <div class="list-item"><span>{{ e.subjectName }} · Class {{ e.className }}</span><span class="muted small">{{ e.examDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No exams scheduled.</p> }</div></section>
            </div>
          }

          @default {
            <div class="grid c4">
              <a class="card stat link" routerLink="/attendance"><span class="label">Attendance this month</span><span class="value">{{ d.attendancePercent === null ? '—' : d.attendancePercent + '%' }}</span></a>
              <a class="card stat link" routerLink="/assignments"><span class="label">Assignments pending</span><span class="value">{{ d.pendingAssignments.length }}</span></a>
              <div class="card stat"><span class="label">Next exam</span><span class="value small-value">{{ d.upcomingExams[0] ? d.upcomingExams[0].subjectName : '—' }}</span><span class="hint">{{ d.upcomingExams[0] ? (d.upcomingExams[0].examDate | date: 'd MMM') : 'Nothing scheduled' }}</span></div>
              <a class="card stat link" routerLink="/fees"><span class="label">Fees pending</span><span class="value">{{ inr(d.pendingFees) }}</span></a>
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
    a.link { text-decoration: none; color: inherit; } a.link:hover { border-color: var(--navy-2); }
    .small-value { font-size: 1.3rem !important; }
  `],
})
export class DashboardComponent {
  private api = inject(ApiService);
  readonly auth = inject(AuthService);
  private kids = inject(ChildrenService);

  readonly today = new Date();
  readonly d = signal<any | null>(null);
  readonly loading = signal(true);
  readonly hm = hm;
  readonly inr = inr;
  readonly firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);
  readonly trend = computed(() => (this.d()?.attendanceTrend ?? []).map((p: any) => ({ label: dayLabel(new Date(p.date + 'T00:00').toLocaleDateString('en', { weekday: 'long' }).toUpperCase()).slice(0, 3), value: p.percent })));
  readonly distribution = computed(() => (this.d()?.studentDistribution ?? []).map((p: any) => ({ label: p.name, value: Number(p.students) })));

  constructor() {
    effect(() => {
      const parent = this.auth.role() === 'PARENT';
      const child = this.kids.selectedId();
      if (parent && child === null) return;            // wait for the child list
      untracked(() => this.load(parent ? child : null));
    });
  }

  private load(studentId: number | null) {
    this.loading.set(true);
    this.api.get<any>('/dashboard', { studentId }).subscribe({
      next: r => { this.d.set(r); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }
}
