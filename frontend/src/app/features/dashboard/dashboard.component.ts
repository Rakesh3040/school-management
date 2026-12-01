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
    <div class="page dashboard-page">
      <header class="page-head">
        <div>
          <h1>Welcome, {{ firstName() }}</h1>
          <p class="muted">{{ today | date: 'EEEE, d MMMM y' }}@if (d()?.studentName && auth.role() === 'PARENT') { · showing {{ d().studentName }} }</p>
        </div>
        @if (d(); as d) {
          @if (d.academicYear) {
            <div class="academic-year"><span>Academic year</span><strong>{{ d.academicYear }}</strong></div>
          }
        }
      </header>

      @if (loading()) { <p class="empty card" role="status">Loading your dashboard…</p> }
      @else if (loadError()) { <section class="card dashboard-error" role="alert"><p>{{ loadError() }}</p><button class="btn" type="button" (click)="reload()">Try again</button></section> }
      @else if (d(); as d) {
        @switch (auth.role()) {

          @case ('ADMIN') {
            <a class="card admin-teacher-attendance" routerLink="/teacher-attendance">
              <span class="attendance-summary-title"><app-icon class="stat-icon teal" name="check" [size]="19" /> Teacher attendance <span class="muted small">Today</span></span>
              @if (adminTeacherAttendance(); as attendance) {
                <span class="attendance-summary-metrics">
                  <span><strong>{{ attendance.present + attendance.late }}</strong><small>Present</small></span>
                  <span><strong>{{ attendance.absent }}</strong><small>Absent</small></span>
                  <span><strong>{{ attendance.missingOut }}</strong><small>Missing OUT</small></span>
                  <span><strong>{{ attendance.pendingCorrections }}</strong><small>Requests pending</small></span>
                </span>
              } @else {
                <span class="muted small">{{ adminTeacherAttendanceError() ?? 'Open teacher attendance management' }}</span>
              }
              <span class="attendance-summary-action">Manage attendance →</span>
            </a>
            <div class="grid dashboard-stats">
              <div class="card stat"><app-icon class="stat-icon blue" name="users" [size]="20" /><span class="label">Total students</span><span class="value">{{ d.totalStudents | number }}</span><span class="hint">Enrolled learners</span></div>
              <div class="card stat"><app-icon class="stat-icon violet" name="briefcase" [size]="20" /><span class="label">Total teachers</span><span class="value">{{ d.totalTeachers | number }}</span><span class="hint">Teaching staff</span></div>
              <div class="card stat"><app-icon class="stat-icon amber" name="heart" [size]="20" /><span class="label">Total parents</span><span class="value">{{ d.totalParents | number }}</span><span class="hint">Connected families</span></div>
              <div class="card stat"><app-icon class="stat-icon teal" name="grid" [size]="20" /><span class="label">Total classes</span><span class="value">{{ d.totalClasses | number }}</span><span class="hint">Active class groups</span></div>
              <div class="card stat"><app-icon class="stat-icon teal" name="sun" [size]="20" /><span class="label">Student attendance today</span>
                <span class="value">{{ d.attendanceTodayPercent === null ? '—' : d.attendanceTodayPercent + '%' }}</span>
                <span class="hint">{{ d.attendanceTodayPercent === null ? 'Not marked yet' : 'Present, late and half days' }}</span></div>
              <div class="card stat"><app-icon class="stat-icon amber" name="wallet" [size]="20" /><span class="label">Fees pending</span><span class="value">{{ inr(d.feeCollection.pending) }}</span><span class="hint">of {{ inr(d.feeCollection.billed) }} billed</span></div>
              <a class="card stat link" routerLink="/leave"><app-icon class="stat-icon blue" name="calendar" [size]="20" /><span class="label">Leave requests waiting</span><span class="value">{{ d.pendingLeaves }}</span><span class="hint">Review</span></a>
              <div class="card stat"><app-icon class="stat-icon violet" name="clipboard" [size]="20" /><span class="label">Assignments submitted (30 days)</span><span class="value">{{ d.assignmentCompletion?.submitted ?? 0 | number }}</span></div>
            </div>
            <div class="grid dashboard-main">
              <section class="card"><div class="card-title"><h2>Attendance, last 7 days</h2></div>
                <app-line-chart [data]="trend()" label="Attendance trend" /></section>
              <section class="card"><div class="card-title"><h2>Recent announcements</h2><a routerLink="/announcements" class="small">All</a></div>
                <div class="list">@for (a of announcementPageItems(); track a.id) { <div class="list-item"><span><strong>{{ a.title }}</strong>@if (a.description) { <small class="muted">{{ a.description }}</small> }</span><span class="muted small">{{ a.startDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No announcements yet.</p> }</div>
                @if (announcementPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="announcementPage() === 0" (click)="changeAnnouncementPage(-1)">Previous</button><span class="muted small">{{ announcementPage() + 1 }} / {{ announcementPageCount() }}</span><button class="btn sm" [disabled]="announcementPage() >= announcementPageCount() - 1" (click)="changeAnnouncementPage(1)">Next</button></div> }</section>
            </div>
            <div class="grid dashboard-two">
              <section class="card"><div class="card-title"><h2>Students per class</h2></div><app-bar-chart [data]="distribution()" label="Students per class" /></section>
              <section class="card"><div class="card-title"><h2>Upcoming exams</h2><a routerLink="/exams" class="small">All</a></div>
                <div class="list">@for (e of examPageItems(); track e.id) { <div class="list-item"><span><strong>{{ e.subjectName }}</strong><small class="muted">{{ e.examName }} · Class {{ e.className }}{{ e.sectionName ? ' · ' + e.sectionName : '' }}</small></span><span class="muted small">{{ e.examDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No exams scheduled.</p> }</div>
                @if (examPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="examPage() === 0" (click)="changeExamPage(-1)">Previous</button><span class="muted small">{{ examPage() + 1 }} / {{ examPageCount() }}</span><button class="btn sm" [disabled]="examPage() >= examPageCount() - 1" (click)="changeExamPage(1)">Next</button></div> }</section>
            </div>
            <div class="grid dashboard-two">
              <section class="card"><div class="card-title"><h2>Recent admissions</h2><a routerLink="/students" class="small">All students</a></div>
                <div class="list">@for (s of adminRecentAdmissions(); track s.id) { <a class="list-item list-link" [routerLink]="['/students', s.id]"><span><strong>{{ s.name }}</strong><small class="muted">{{ s.admissionNumber }} · {{ s.className ?? 'Unassigned' }}</small></span><span class="muted small">{{ s.admissionDate ? (s.admissionDate | date: 'd MMM') : '' }}</span></a> }
                  @empty { <p class="muted">{{ adminAdmissionsError() ?? 'No recent admissions.' }}</p> }</div>
                @if (adminAdmissionsTotalPages() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="adminAdmissionsPage() === 0" (click)="changeAdmissionPage(-1)">Previous</button><span class="muted small">{{ adminAdmissionsPage() + 1 }} / {{ adminAdmissionsTotalPages() }}</span><button class="btn sm" [disabled]="adminAdmissionsPage() >= adminAdmissionsTotalPages() - 1" (click)="changeAdmissionPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Recent activity</h2><a routerLink="/audit-logs" class="small">Audit log</a></div>
                <div class="list">@for (a of adminRecentActivities(); track a.id) { <div class="list-item"><span>{{ a.action }} · {{ a.entityType }} #{{ a.entityId }}<br /><small class="muted">User {{ a.userId }}</small></span><span class="muted small">{{ a.createdAt | date: 'd MMM, h:mm a' }}</span></div> }
                  @empty { <p class="muted">{{ adminActivityError() ?? 'No recent activity.' }}</p> }</div>
                @if (adminActivityTotalPages() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="adminActivityPage() === 0" (click)="changeActivityPage(-1)">Previous</button><span class="muted small">{{ adminActivityPage() + 1 }} / {{ adminActivityTotalPages() }}</span><button class="btn sm" [disabled]="adminActivityPage() >= adminActivityTotalPages() - 1" (click)="changeActivityPage(1)">Next</button></div> }</section>
            </div>
          }

          @case ('TEACHER') {
            <div class="dashboard-teacher">
            @if (teacherProfile(); as teacher) {
              <section class="card teacher-profile">
                <app-profile-photo resourcePath="/teachers" [recordId]="teacher.id" [hasPhoto]="teacher.hasPhoto" [name]="teacher.name" [diameter]="64" />
                <div class="profile-copy">
                  <span class="profile-kicker">Teacher profile</span>
                  <h2>{{ teacher.name }}</h2>
                  <p class="muted">{{ teacher.designation ?? 'Teacher' }} · {{ teacher.department ?? 'School staff' }}</p>
                  <div class="profile-meta">
                    @if (teacher.employeeCode) { <span><app-icon name="briefcase" [size]="14" />{{ teacher.employeeCode }}</span> }
                    @if (teacher.email) { <span><app-icon name="mail" [size]="14" />{{ teacher.email }}</span> }
                  </div>
                </div>
              </section>
            }
            <div class="grid dashboard-teacher-stats">
              <div class="card stat"><app-icon class="stat-icon blue" name="calendar" [size]="20" /><span class="label">Today's classes</span><span class="value">{{ d.todaysClasses }}</span></div>
              <div class="card stat"><app-icon class="stat-icon violet" name="layers" [size]="20" /><span class="label">Assigned class sections</span><span class="value">{{ teacherScope().length }}</span></div>
              <div class="card stat"><app-icon class="stat-icon teal" name="users" [size]="20" /><span class="label">Students assigned</span><span class="value">{{ teacherStudentCount() ?? '—' }}</span></div>
              <a class="card stat link" routerLink="/attendance"><app-icon class="stat-icon amber" name="check" [size]="20" /><span class="label">Attendance pending</span><span class="value">{{ d.attendancePending }}</span><span class="hint">Classes not marked today</span></a>
              <a class="card stat link" routerLink="/assignments"><app-icon class="stat-icon blue" name="edit" [size]="20" /><span class="label">Assignments to grade</span><span class="value">{{ d.assignmentsToGrade }}</span></a>
              <a class="card stat link" routerLink="/leave"><app-icon class="stat-icon violet" name="calendar" [size]="20" /><span class="label">Leave requests</span><span class="value">{{ d.pendingLeaves }}</span></a>
            </div>
            <div class="grid dashboard-teacher-grid">
              <section class="card"><div class="card-title"><h2>Today's timetable</h2><a routerLink="/timetable" class="small">Full week</a></div>
                <div class="timetable-list">@for (t of teacherTimetableItems(); track t.id) { <div class="timetable-item"><time>{{ hm(t.startTime) }}</time><div class="schedule-line"></div><div class="schedule-content"><strong>{{ t.subjectName }}</strong><small class="muted">Class {{ t.className }}-{{ t.sectionName }}@if (t.roomNumber) { · Room {{ t.roomNumber }} }</small></div></div> } @empty { <p class="empty-inline">No classes today.</p> }</div>
                @if (teacherTimetablePageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="timetablePage() === 0" (click)="changeTimetablePage(-1)">Previous</button><span class="muted small">{{ timetablePage() + 1 }} / {{ teacherTimetablePageCount() }}</span><button class="btn sm" [disabled]="timetablePage() >= teacherTimetablePageCount() - 1" (click)="changeTimetablePage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Upcoming exams</h2></div>
                <div class="exam-list">@for (e of examPageItems(); track e.id) { <div class="exam-item"><div class="exam-date"><strong>{{ e.examDate | date: 'd' }}</strong><span>{{ e.examDate | date: 'MMM' }}</span></div><div class="exam-copy"><strong>{{ e.subjectName }}</strong><small class="muted">{{ e.examName }} · Class {{ e.className }}{{ e.sectionName ? '-' + e.sectionName : '' }}</small></div></div> } @empty { <p class="empty-inline">No exams scheduled.</p> }</div>
                @if (examPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="examPage() === 0" (click)="changeExamPage(-1)">Previous</button><span class="muted small">{{ examPage() + 1 }} / {{ examPageCount() }}</span><button class="btn sm" [disabled]="examPage() >= examPageCount() - 1" (click)="changeExamPage(1)">Next</button></div> }</section>
            </div>
            <div class="grid dashboard-teacher-grid">
              <section class="card"><div class="card-title"><h2>Assigned classes</h2></div>
                <div class="class-list">@for (scope of teacherClassItems(); track scope.classId + '-' + scope.sectionId) { <div class="class-item"><div class="class-icon"><app-icon name="layers" [size]="16" /></div><div><strong>{{ scope.className }} · {{ scope.sectionName }}</strong><small class="muted">{{ teacherSubjects(scope.classId, scope.sectionId) }}</small></div></div> }
                  @empty { <p class="empty-inline">{{ teacherScopeError() ?? 'No class sections assigned.' }}</p> }</div>
                @if (teacherClassPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="classPage() === 0" (click)="changeClassPage(-1)">Previous</button><span class="muted small">{{ classPage() + 1 }} / {{ teacherClassPageCount() }}</span><button class="btn sm" [disabled]="classPage() >= teacherClassPageCount() - 1" (click)="changeClassPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Recent activity</h2><a routerLink="/notifications" class="small">Notifications</a></div>
                <div class="activity-list">@for (n of teacherActivityItems(); track n.id) { <div class="activity-item"><div class="activity-icon"><app-icon name="bell" [size]="15" /></div><div class="activity-copy"><strong>{{ n.title }}</strong><small class="muted">{{ n.message }}</small></div><time class="muted small">{{ n.createdAt | date: 'd MMM, h:mm a' }}</time></div> }
                  @empty { <p class="empty-inline">{{ teacherActivityError() ?? 'No recent activity.' }}</p> }</div>
                @if (teacherActivityPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="activityPage() === 0" (click)="changeTeacherActivityPage(-1)">Previous</button><span class="muted small">{{ activityPage() + 1 }} / {{ teacherActivityPageCount() }}</span><button class="btn sm" [disabled]="activityPage() >= teacherActivityPageCount() - 1" (click)="changeTeacherActivityPage(1)">Next</button></div> }</section>
            </div>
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
                <div class="list">@for (t of parentTimetableItems(); track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}</span><span class="muted small">{{ t.teacherName }}</span></div> } @empty { <p class="muted">No classes today.</p> }</div>
                @if (parentTimetablePageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="parentTimetablePage() === 0" (click)="changeParentTimetablePage(-1)">Previous</button><span class="muted small">{{ parentTimetablePage() + 1 }} / {{ parentTimetablePageCount() }}</span><button class="btn sm" [disabled]="parentTimetablePage() >= parentTimetablePageCount() - 1" (click)="changeParentTimetablePage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Due soon</h2><a routerLink="/assignments" class="small">All</a></div>
                <div class="list">@for (a of parentAssignmentItems(); track a.id) { <div class="list-item"><span>{{ a.title }}<br /><small class="muted">{{ a.subject }}</small></span><span class="muted small">{{ a.dueDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No assignments due.</p> }</div>
                @if (parentAssignmentPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="parentAssignmentPage() === 0" (click)="changeParentAssignmentPage(-1)">Previous</button><span class="muted small">{{ parentAssignmentPage() + 1 }} / {{ parentAssignmentPageCount() }}</span><button class="btn sm" [disabled]="parentAssignmentPage() >= parentAssignmentPageCount() - 1" (click)="changeParentAssignmentPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Recent results</h2><a routerLink="/results" class="small">All results</a></div>
                <div class="list">@for (m of parentMarksItems(); track m.id) { <div class="list-item"><span>{{ m.subjectName }}<br /><small class="muted">{{ m.examName }}</small></span><span><strong>{{ m.marksObtained }}</strong>/{{ m.maxMarks }} <app-badge [value]="m.grade" /></span></div> } @empty { <p class="muted">No published results yet.</p> }</div>
                @if (parentMarksPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="parentMarksPage() === 0" (click)="changeParentMarksPage(-1)">Previous</button><span class="muted small">{{ parentMarksPage() + 1 }} / {{ parentMarksPageCount() }}</span><button class="btn sm" [disabled]="parentMarksPage() >= parentMarksPageCount() - 1" (click)="changeParentMarksPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Announcements and events</h2><a routerLink="/announcements" class="small">All</a></div>
                <div class="list">@for (e of parentEventItems(); track e.id) { <div class="list-item"><span>{{ e.title }}<br /><small class="muted">{{ e.location }}</small></span><span class="muted small">{{ e.eventDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No upcoming school events.</p> }</div>
                @if (parentEventPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="parentEventPage() === 0" (click)="changeParentEventPage(-1)">Previous</button><span class="muted small">{{ parentEventPage() + 1 }} / {{ parentEventPageCount() }}</span><button class="btn sm" [disabled]="parentEventPage() >= parentEventPageCount() - 1" (click)="changeParentEventPage(1)">Next</button></div> }</section>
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
                <div class="list">@for (t of studentTimetableItems(); track t.id) { <div class="list-item"><span><strong>{{ hm(t.startTime) }}</strong> &nbsp;{{ t.subjectName }}</span><span class="muted small">{{ t.teacherName }}</span></div> } @empty { <p class="muted">No classes today.</p> }</div>
                @if (studentTimetablePageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="studentTimetablePage() === 0" (click)="changeStudentTimetablePage(-1)">Previous</button><span class="muted small">{{ studentTimetablePage() + 1 }} / {{ studentTimetablePageCount() }}</span><button class="btn sm" [disabled]="studentTimetablePage() >= studentTimetablePageCount() - 1" (click)="changeStudentTimetablePage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Due soon</h2><a routerLink="/assignments" class="small">All</a></div>
                <div class="list">@for (a of studentAssignmentItems(); track a.id) { <div class="list-item"><span>{{ a.title }}<br /><small class="muted">{{ a.subject }}</small></span><span class="muted small">{{ a.dueDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">You are all caught up.</p> }</div>
                @if (studentAssignmentPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="studentAssignmentPage() === 0" (click)="changeStudentAssignmentPage(-1)">Previous</button><span class="muted small">{{ studentAssignmentPage() + 1 }} / {{ studentAssignmentPageCount() }}</span><button class="btn sm" [disabled]="studentAssignmentPage() >= studentAssignmentPageCount() - 1" (click)="changeStudentAssignmentPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Recent marks</h2><a routerLink="/results" class="small">All results</a></div>
                <div class="list">@for (m of studentMarksItems(); track m.id) { <div class="list-item"><span>{{ m.subjectName }}<br /><small class="muted">{{ m.examName }}</small></span><span><strong>{{ m.marksObtained }}</strong>/{{ m.maxMarks }} <app-badge [value]="m.grade" /></span></div> } @empty { <p class="muted">No published results yet.</p> }</div>
                @if (studentMarksPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="studentMarksPage() === 0" (click)="changeStudentMarksPage(-1)">Previous</button><span class="muted small">{{ studentMarksPage() + 1 }} / {{ studentMarksPageCount() }}</span><button class="btn sm" [disabled]="studentMarksPage() >= studentMarksPageCount() - 1" (click)="changeStudentMarksPage(1)">Next</button></div> }</section>
              <section class="card"><div class="card-title"><h2>Upcoming events</h2><a routerLink="/events" class="small">All</a></div>
                <div class="list">@for (e of studentEventItems(); track e.id) { <div class="list-item"><span>{{ e.title }}<br /><small class="muted">{{ e.location }}</small></span><span class="muted small">{{ e.eventDate | date: 'd MMM' }}</span></div> } @empty { <p class="muted">No upcoming events.</p> }</div>
                @if (studentEventPageCount() > 1) { <div class="dashboard-pager"><button class="btn sm" [disabled]="studentEventPage() === 0" (click)="changeStudentEventPage(-1)">Previous</button><span class="muted small">{{ studentEventPage() + 1 }} / {{ studentEventPageCount() }}</span><button class="btn sm" [disabled]="studentEventPage() >= studentEventPageCount() - 1" (click)="changeStudentEventPage(1)">Next</button></div> }</section>
            </div>
          }
        }
      }
    </div>`,
  styles: [`
    :host { display: block; min-width: 0; }
    .dashboard-page {
      width: 100%;
      max-width: none;
      padding: clamp(12px, 1.5vw, 22px);
      padding-bottom: clamp(20px, 3vw, 40px);
    }
    .dashboard-page .page-head { margin-bottom: 14px; }
    .academic-year {
      display: grid;
      gap: 1px;
      min-width: 112px;
      padding: 7px 10px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      text-align: right;
    }
    .academic-year span { color: var(--color-text-secondary); font-size: 0.68rem; }
    .academic-year strong { color: var(--color-primary); font-size: 0.82rem; }
    .dashboard-stats,
    .dashboard-main,
    .dashboard-two { margin-top: 12px; }
    .dashboard-stats {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .dashboard-main {
      grid-template-columns: minmax(0, 1.75fr) minmax(280px, 0.75fr);
    }
    .dashboard-two {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .dashboard-stats,
    .dashboard-main,
    .dashboard-two { gap: clamp(10px, 1vw, 16px); }
    .dashboard-page :is(.dashboard-main, .dashboard-two) > .card {
      min-height: 230px;
    }
    .dashboard-page .stat {
      min-height: 112px;
      padding: 14px 16px;
    }
    .dashboard-page .card-title {
      margin-bottom: 10px;
    }
    .dashboard-page .list-item {
      min-height: 43px;
      padding: 7px 0;
      gap: 12px;
    }
    .dashboard-page .list-item strong { display: block; }
    .dashboard-page .list-item small { display: block; margin-top: 2px; }
    .dashboard-page app-line-chart,
    .dashboard-page app-bar-chart { display: block; min-width: 0; }
    .dashboard-page app-line-chart svg,
    .dashboard-page app-bar-chart svg { max-height: 240px; }
    .dashboard-pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--color-border-light);
    }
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
    .dashboard-teacher { min-width: 0; }
    .dashboard-teacher .teacher-profile {
      min-height: 112px;
      margin: 0 0 12px;
      align-items: center;
      gap: 14px;
      padding: 14px 16px;
    }
    .dashboard-teacher .profile-copy { min-width: 0; }
    .dashboard-teacher .profile-copy h2 { margin: 1px 0 2px; font-size: 1.08rem; }
    .dashboard-teacher .profile-kicker {
      display: block;
      color: var(--color-text-secondary);
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .dashboard-teacher .profile-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 16px;
      margin-top: 6px;
      color: var(--color-text-secondary);
      font-size: 0.78rem;
    }
    .dashboard-teacher .profile-meta span {
      display: inline-flex;
      min-width: 0;
      align-items: center;
      gap: 5px;
      overflow-wrap: anywhere;
    }
    .dashboard-teacher-stats {
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: clamp(8px, 0.8vw, 12px);
    }
    .dashboard-teacher-stats .stat {
      min-height: 112px;
      padding: 12px 14px;
    }
    .dashboard-teacher-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: clamp(10px, 1vw, 16px);
      margin-top: 12px;
    }
    .dashboard-teacher-grid > .card {
      min-height: 0;
      padding: 14px 16px;
    }
    .dashboard-teacher-grid .card-title { margin-bottom: 8px; }
    .timetable-list,
    .exam-list,
    .class-list,
    .activity-list { display: grid; }
    .timetable-item {
      display: grid;
      grid-template-columns: 58px 18px minmax(0, 1fr);
      align-items: center;
      min-height: 48px;
    }
    .timetable-item time {
      color: var(--color-primary);
      font-size: 0.78rem;
      font-weight: 700;
    }
    .schedule-line {
      position: relative;
      width: 1px;
      height: 100%;
      min-height: 48px;
      justify-self: center;
      background: var(--color-border);
    }
    .schedule-line::before {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 7px;
      height: 7px;
      border: 2px solid var(--color-surface);
      border-radius: 50%;
      background: var(--color-accent);
      box-shadow: 0 0 0 1px var(--color-accent);
      content: '';
      transform: translate(-50%, -50%);
    }
    .schedule-content,
    .exam-copy,
    .class-item > div:last-child,
    .activity-copy { min-width: 0; }
    .schedule-content strong,
    .exam-copy strong,
    .class-item strong,
    .activity-copy strong { display: block; }
    .schedule-content small,
    .exam-copy small,
    .class-item small,
    .activity-copy small { display: block; margin-top: 2px; }
    .exam-item {
      display: grid;
      grid-template-columns: 48px minmax(0, 1fr);
      align-items: center;
      gap: 10px;
      min-height: 58px;
      border-bottom: 1px solid var(--color-border-light);
    }
    .exam-item:last-child { border-bottom: 0; }
    .exam-date {
      display: grid;
      place-items: center;
      min-height: 44px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-secondary);
      line-height: 1;
    }
    .exam-date strong { color: var(--color-primary); font-size: 1.05rem; }
    .exam-date span { color: var(--color-text-secondary); font-size: 0.65rem; text-transform: uppercase; }
    .class-item,
    .activity-item {
      display: grid;
      align-items: center;
      min-height: 58px;
      border-bottom: 1px solid var(--color-border-light);
    }
    .class-item {
      grid-template-columns: 36px minmax(0, 1fr);
      gap: 10px;
    }
    .class-item:last-child,
    .activity-item:last-child { border-bottom: 0; }
    .class-icon,
    .activity-icon {
      display: grid;
      width: 32px;
      height: 32px;
      place-items: center;
      border-radius: 10px;
      background: var(--color-primary-light);
      color: var(--color-primary);
    }
    .activity-item {
      grid-template-columns: 36px minmax(0, 1fr) auto;
      gap: 10px;
    }
    .activity-item time { white-space: nowrap; }
    .empty-inline {
      display: grid;
      min-height: 92px;
      place-items: center;
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-md);
      color: var(--color-text-secondary);
      text-align: center;
    }
    @media (max-width: 1023px) {
      .dashboard-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .dashboard-main { grid-template-columns: minmax(0, 1fr); }
      .dashboard-page :is(.dashboard-main, .dashboard-two) > .card { min-height: 0; }
      .dashboard-teacher-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 767px) {
      .dashboard-page { padding: 12px 12px calc(92px + env(safe-area-inset-bottom)); }
      .dashboard-page .page-head { margin-bottom: 10px; }
      .dashboard-two { grid-template-columns: minmax(0, 1fr); }
      .dashboard-stats,
      .dashboard-main,
      .dashboard-two { margin-top: 10px; }
      .dashboard-page .stat { min-height: 104px; }
      .dashboard-pager .btn { min-height: 40px; }
      .dashboard-teacher-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .dashboard-teacher-grid { grid-template-columns: minmax(0, 1fr); }
      .dashboard-teacher-grid > .card { min-height: 0; }
      .dashboard-teacher .teacher-profile { min-height: 104px; }
      .activity-item { grid-template-columns: 36px minmax(0, 1fr); }
      .activity-item time { grid-column: 2; }
    }
    @media (max-width: 480px) {
      .academic-year { display: none; }
      .dashboard-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .dashboard-page .stat { min-height: 108px; padding: 12px; }
      .dashboard-page .stat-icon { top: 12px; right: 10px; width: 34px; height: 34px; }
      .stat .label { max-width: calc(100% - 38px); }
      .stat .value { font-size: 1.45rem; }
      .teacher-profile, .profile-summary { align-items: flex-start; }
      .dashboard-error { align-items: flex-start; flex-direction: column; }
    }
    @media (max-width: 350px) {
      .dashboard-stats { grid-template-columns: minmax(0, 1fr); }
      .dashboard-teacher-stats { grid-template-columns: minmax(0, 1fr); }
    }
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
  readonly adminAdmissionsPage = signal(0);
  readonly adminAdmissionsTotalPages = signal(0);
  readonly adminActivityPage = signal(0);
  readonly adminActivityTotalPages = signal(0);
  readonly adminTeacherAttendance = signal<any | null>(null);
  readonly adminTeacherAttendanceError = signal<string | null>(null);
  readonly announcementPage = signal(0);
  readonly examPage = signal(0);
  readonly timetablePage = signal(0);
  readonly classPage = signal(0);
  readonly activityPage = signal(0);
  readonly parentTimetablePage = signal(0);
  readonly parentAssignmentPage = signal(0);
  readonly parentMarksPage = signal(0);
  readonly parentEventPage = signal(0);
  readonly studentTimetablePage = signal(0);
  readonly studentAssignmentPage = signal(0);
  readonly studentMarksPage = signal(0);
  readonly studentEventPage = signal(0);
  readonly pageSize = 5;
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
  readonly announcementPageItems = computed(() => this.pageItems(this.d()?.recentAnnouncements ?? [], this.announcementPage()));
  readonly announcementPageCount = computed(() => this.pageCount(this.d()?.recentAnnouncements?.length ?? 0));
  readonly examPageItems = computed(() => this.pageItems(this.d()?.upcomingExams ?? [], this.examPage()));
  readonly examPageCount = computed(() => this.pageCount(this.d()?.upcomingExams?.length ?? 0));
  readonly teacherTimetableItems = computed(() => this.pageItems(this.d()?.todaysTimetable ?? [], this.timetablePage()));
  readonly teacherTimetablePageCount = computed(() => this.pageCount(this.d()?.todaysTimetable?.length ?? 0));
  readonly teacherClassItems = computed(() => this.pageItems(this.teacherScope(), this.classPage()));
  readonly teacherClassPageCount = computed(() => this.pageCount(this.teacherScope().length));
  readonly teacherActivityItems = computed(() => this.pageItems(this.teacherActivity(), this.activityPage()));
  readonly teacherActivityPageCount = computed(() => this.pageCount(this.teacherActivity().length));
  readonly parentTimetableItems = computed(() => this.pageItems(this.d()?.todaysTimetable ?? [], this.parentTimetablePage()));
  readonly parentTimetablePageCount = computed(() => this.pageCount(this.d()?.todaysTimetable?.length ?? 0));
  readonly parentAssignmentItems = computed(() => this.pageItems(this.d()?.pendingAssignments ?? [], this.parentAssignmentPage()));
  readonly parentAssignmentPageCount = computed(() => this.pageCount(this.d()?.pendingAssignments?.length ?? 0));
  readonly parentMarksItems = computed(() => this.pageItems(this.d()?.recentMarks ?? [], this.parentMarksPage()));
  readonly parentMarksPageCount = computed(() => this.pageCount(this.d()?.recentMarks?.length ?? 0));
  readonly parentEventItems = computed(() => this.pageItems(this.d()?.upcomingEvents ?? [], this.parentEventPage()));
  readonly parentEventPageCount = computed(() => this.pageCount(this.d()?.upcomingEvents?.length ?? 0));
  readonly studentTimetableItems = computed(() => this.pageItems(this.d()?.todaysTimetable ?? [], this.studentTimetablePage()));
  readonly studentTimetablePageCount = computed(() => this.pageCount(this.d()?.todaysTimetable?.length ?? 0));
  readonly studentAssignmentItems = computed(() => this.pageItems(this.d()?.pendingAssignments ?? [], this.studentAssignmentPage()));
  readonly studentAssignmentPageCount = computed(() => this.pageCount(this.d()?.pendingAssignments?.length ?? 0));
  readonly studentMarksItems = computed(() => this.pageItems(this.d()?.recentMarks ?? [], this.studentMarksPage()));
  readonly studentMarksPageCount = computed(() => this.pageCount(this.d()?.recentMarks?.length ?? 0));
  readonly studentEventItems = computed(() => this.pageItems(this.d()?.upcomingEvents ?? [], this.studentEventPage()));
  readonly studentEventPageCount = computed(() => this.pageCount(this.d()?.upcomingEvents?.length ?? 0));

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

  changeAnnouncementPage(delta: number) {
    this.announcementPage.update(page => Math.max(0, Math.min(this.announcementPageCount() - 1, page + delta)));
  }

  changeExamPage(delta: number) {
    this.examPage.update(page => Math.max(0, Math.min(this.examPageCount() - 1, page + delta)));
  }

  changeTimetablePage(delta: number) {
    this.timetablePage.update(page => Math.max(0, Math.min(this.teacherTimetablePageCount() - 1, page + delta)));
  }

  changeClassPage(delta: number) {
    this.classPage.update(page => Math.max(0, Math.min(this.teacherClassPageCount() - 1, page + delta)));
  }

  changeTeacherActivityPage(delta: number) {
    this.activityPage.update(page => Math.max(0, Math.min(this.teacherActivityPageCount() - 1, page + delta)));
  }

  changeParentTimetablePage(delta: number) {
    this.parentTimetablePage.update(page => Math.max(0, Math.min(this.parentTimetablePageCount() - 1, page + delta)));
  }

  changeParentAssignmentPage(delta: number) {
    this.parentAssignmentPage.update(page => Math.max(0, Math.min(this.parentAssignmentPageCount() - 1, page + delta)));
  }

  changeParentMarksPage(delta: number) {
    this.parentMarksPage.update(page => Math.max(0, Math.min(this.parentMarksPageCount() - 1, page + delta)));
  }

  changeParentEventPage(delta: number) {
    this.parentEventPage.update(page => Math.max(0, Math.min(this.parentEventPageCount() - 1, page + delta)));
  }

  changeStudentTimetablePage(delta: number) {
    this.studentTimetablePage.update(page => Math.max(0, Math.min(this.studentTimetablePageCount() - 1, page + delta)));
  }

  changeStudentAssignmentPage(delta: number) {
    this.studentAssignmentPage.update(page => Math.max(0, Math.min(this.studentAssignmentPageCount() - 1, page + delta)));
  }

  changeStudentMarksPage(delta: number) {
    this.studentMarksPage.update(page => Math.max(0, Math.min(this.studentMarksPageCount() - 1, page + delta)));
  }

  changeStudentEventPage(delta: number) {
    this.studentEventPage.update(page => Math.max(0, Math.min(this.studentEventPageCount() - 1, page + delta)));
  }

  changeAdmissionPage(delta: number) {
    const page = Math.max(0, Math.min(this.adminAdmissionsTotalPages() - 1, this.adminAdmissionsPage() + delta));
    this.loadAdminAdmissions(page);
  }

  changeActivityPage(delta: number) {
    const page = Math.max(0, Math.min(this.adminActivityTotalPages() - 1, this.adminActivityPage() + delta));
    this.loadAdminActivity(page);
  }

  private pageItems(items: any[], page: number): any[] {
    const start = page * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private pageCount(total: number): number {
    return Math.ceil(total / this.pageSize);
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
      this.loadAdminAdmissions(0);
      this.loadAdminActivity(0);
      this.api.get<any>('/teacher-attendance/admin/summary').subscribe({
        next: summary => this.adminTeacherAttendance.set(summary),
        error: error => this.adminTeacherAttendanceError.set(errorMessage(error)),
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

  private loadAdminAdmissions(page: number) {
    this.api.page<any>('/students', { page, size: this.pageSize, sort: 'createdAt,desc' }).subscribe({
      next: p => {
        this.adminRecentAdmissions.set(p.content);
        this.adminAdmissionsPage.set(page);
        this.adminAdmissionsTotalPages.set(p.totalPages ?? 0);
      },
      error: e => this.adminAdmissionsError.set(errorMessage(e)),
    });
  }

  private loadAdminActivity(page: number) {
    this.api.page<any>('/audit-logs', { page, size: this.pageSize, sort: 'createdAt,desc' }).subscribe({
      next: p => {
        this.adminRecentActivities.set(p.content);
        this.adminActivityPage.set(page);
        this.adminActivityTotalPages.set(p.totalPages ?? 0);
      },
      error: e => this.adminActivityError.set(errorMessage(e)),
    });
  }
}
