import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { GoogleMapComponent } from '../../shared/google-map.component';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { PagerComponent } from '../../shared/pager.component';
import { ProfilePhotoComponent } from '../../shared/profile-photo.component';
import { downloadFile } from '../assignments/download';

type PunchType = 'IN' | 'OUT';
type CorrectionType = 'MISSED_IN' | 'MISSED_OUT' | 'INCORRECT_TIME' | 'NOT_RECORDED' | 'INCORRECT_SHIFT';
type CorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface AttendanceRecord {
  id: number;
  teacherId: number;
  employeeCode: string;
  teacherName: string;
  attendanceDate: string;
  inAt: string | null;
  outAt: string | null;
  status: string;
  inLatitude: number | null;
  inLongitude: number | null;
  outLatitude: number | null;
  outLongitude: number | null;
  inOverridden: boolean;
  outOverridden: boolean;
  inOverrideReason: string | null;
  outOverrideReason: string | null;
  workedMinutes: number;
}

interface CorrectionRecord {
  id: number;
  requestNumber: string;
  teacherName: string;
  employeeCode: string;
  attendanceDate: string;
  requestType: CorrectionType;
  requestedInTime: string | null;
  requestedOutTime: string | null;
  reason: string;
  attachmentUrl: string | null;
  status: CorrectionStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
}

interface AttendanceSettings {
  schoolName: string;
  campusLatitude: number | null;
  campusLongitude: number | null;
  geofenceRadiusMeters: number | null;
  shiftStart: string | null;
  shiftEnd: string | null;
  shiftGraceMinutes: number;
  timezoneId: string;
  today: string;
  googleMapsApiKey: string;
}

const CORRECTION_TYPES: { value: CorrectionType; label: string }[] = [
  { value: 'MISSED_IN', label: 'Missed IN punch' },
  { value: 'MISSED_OUT', label: 'Missed OUT punch' },
  { value: 'INCORRECT_TIME', label: 'Incorrect attendance time' },
  { value: 'NOT_RECORDED', label: 'Attendance not recorded' },
  { value: 'INCORRECT_SHIFT', label: 'Incorrect shift' },
];

@Component({
  selector: 'app-teacher-attendance',
  imports: [FormsModule, RouterLink, BadgeComponent, GoogleMapComponent, IconComponent, ModalComponent, PagerComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page teacher-attendance-page">
      <header class="page-head">
        <div>
          <h1>Teacher attendance</h1>
          <p class="muted">{{ auth.has('ADMIN') ? 'Monitor staff attendance, review requests and export reports.' : 'Record your attendance and manage your attendance history.' }}</p>
        </div>
        @if (settings(); as s) { <span class="timezone-chip">{{ s.timezoneId }}</span> }
      </header>

      @if (loading()) {
        <p class="empty card" role="status">Loading attendance…</p>
      } @else if (loadError()) {
        <section class="card form-error" role="alert">{{ loadError() }}</section>
      } @else if (auth.has('TEACHER')) {
        @if (profile(); as teacher) {
          <section class="card teacher-identity">
            <app-profile-photo resourcePath="/teachers" [recordId]="teacher.id" [hasPhoto]="teacher.hasPhoto" [name]="teacher.name" [diameter]="56" />
            <div class="identity-main">
              <span class="eyebrow">Teacher attendance</span>
              <h2>{{ teacher.name }}</h2>
              <p class="muted">{{ teacher.employeeCode }} · {{ teacher.department ?? 'School staff' }}</p>
            </div>
            <div class="identity-date"><span>Today</span><strong>{{ formatDate(settings()?.today ?? null) }}</strong></div>
          </section>
          <nav class="tabs" aria-label="Teacher attendance sections">
            <button type="button" [class.active]="teacherTab() === 'today'" (click)="teacherTab.set('today')">Dashboard</button>
            <button type="button" [class.active]="teacherTab() === 'history'" (click)="openTeacherHistory()">Attendance log</button>
            <button type="button" [class.active]="teacherTab() === 'calendar'" (click)="openTeacherCalendar()">Calendar</button>
            <button type="button" [class.active]="teacherTab() === 'requests'" (click)="openTeacherRequests()">Requests</button>
          </nav>

          @if (teacherTab() === 'today') {
            <div class="teacher-dashboard">
              <section class="card punch-card">
                <div class="section-heading"><div><h2>Today's attendance</h2><p class="muted small">{{ shiftLabel() }}</p></div><app-badge [value]="todayRecord()?.status ?? 'NOT MARKED'" /></div>
                <div class="punch-times">
                  <div class="punch-time"><span>IN time</span><strong>{{ formatTime(todayRecord()?.inAt ?? null) }}</strong></div>
                  <div class="punch-time"><span>OUT time</span><strong>{{ formatTime(todayRecord()?.outAt ?? null) }}</strong></div>
                  <div class="punch-time"><span>Working hours</span><strong>{{ workedHours(todayRecord()?.workedMinutes ?? 0) }}</strong></div>
                </div>
                <div class="punch-actions">
                  <button type="button" class="btn punch-in" [disabled]="punching() || !!todayRecord()?.inAt || !canPunch()" (click)="punch('IN')">
                    <app-icon name="check" [size]="18" />{{ punching() ? 'Recording…' : 'IN — Mark arrival' }}
                  </button>
                  <button type="button" class="btn punch-out" [disabled]="punching() || !todayRecord()?.inAt || !!todayRecord()?.outAt || !canPunch()" (click)="punch('OUT')">
                    <app-icon name="logout" [size]="18" />{{ punching() ? 'Recording…' : 'OUT — Mark departure' }}
                  </button>
                </div>
                @if (punchError()) { <p class="form-error" role="alert">{{ punchError() }}</p> }
                @if (!canPunch()) { <p class="muted small setup-hint">Attendance punching needs a configured school shift and campus geofence. Contact an administrator.</p> }
              </section>
              <section class="card map-card">
                <div class="section-heading"><div><h2>School campus</h2><p class="muted small">Permitted radius: {{ settings()?.geofenceRadiusMeters ?? 'Not set' }} m</p></div></div>
                <app-google-map [latitude]="settings()?.campusLatitude ?? null" [longitude]="settings()?.campusLongitude ?? null" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="School campus location" />
              </section>
              <section class="card location-card">
                <div class="section-heading"><div><h2>Latest punch location</h2><p class="muted small">GPS is accessed only when you punch IN or OUT.</p></div></div>
                @if (todayRecord()?.outLatitude !== null && todayRecord()?.outLatitude !== undefined) {
                  <app-google-map [latitude]="todayRecord()?.outLatitude ?? null" [longitude]="todayRecord()?.outLongitude ?? null" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="OUT punch location" />
                } @else if (todayRecord()?.inLatitude !== null && todayRecord()?.inLatitude !== undefined) {
                  <app-google-map [latitude]="todayRecord()?.inLatitude ?? null" [longitude]="todayRecord()?.inLongitude ?? null" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="IN punch location" />
                } @else { <p class="empty-note">No punch location recorded today.</p> }
              </section>
              <section class="card month-summary">
                <div class="section-heading"><div><h2>Monthly summary</h2><p class="muted small">{{ month }}</p></div><input class="input month-input" type="month" [value]="month" (change)="setMonth($any($event.target).value)" /></div>
                <div class="summary-metrics">
                  <div><strong>{{ monthly()?.present ?? 0 }}</strong><span>Present</span></div>
                  <div><strong>{{ monthly()?.late ?? 0 }}</strong><span>Late</span></div>
                  <div><strong>{{ monthly()?.absent ?? 0 }}</strong><span>Absent</span></div>
                  <div><strong>{{ monthly()?.missingOut ?? 0 }}</strong><span>Missing OUT</span></div>
                  <div><strong>{{ workedHours(monthly()?.totalWorkedMinutes ?? 0) }}</strong><span>Hours worked</span></div>
                </div>
              </section>
            </div>
          }

          @if (teacherTab() === 'history') {
            <section class="card">
              <div class="section-heading"><div><h2>Attendance log</h2><p class="muted small">Filter your own attendance records.</p></div></div>
              <div class="filter-row">
                <label>From <input class="input" type="date" [(ngModel)]="fromDate" (change)="loadRecords()" /></label>
                <label>To <input class="input" type="date" [(ngModel)]="toDate" (change)="loadRecords()" /></label>
                <button class="btn" type="button" (click)="setTodayFilter()">Today</button>
                <button class="btn" type="button" (click)="setMonthFilter()">This month</button>
              </div>
              <div class="table-wrap"><table class="table attendance-table">
                <thead><tr><th>Date</th><th>IN</th><th>OUT</th><th>Shift</th><th>Location</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  @for (r of records(); track r.id) {
                    <tr><td>{{ formatDate(r.attendanceDate, 'long') }}</td><td>{{ formatTime(r.inAt) }}</td><td>{{ formatTime(r.outAt) }}</td>
                      <td>{{ shiftLabel() }}</td><td>{{ hasLocation(r) ? 'GPS recorded' : '—' }}</td><td><app-badge [value]="recordStatus(r)" /></td>
                      <td><button class="btn sm" type="button" (click)="selectedRecord.set(r)">Details</button></td></tr>
                  } @empty { <tr><td colspan="7" class="empty">No attendance records for this period.</td></tr> }
                </tbody>
              </table></div>
              <app-pager [page]="recordPage()" [size]="recordSize()" [total]="recordTotal()" [totalPages]="recordPages()" (pageChange)="setRecordPage($event)" (sizeChange)="setRecordSize($event)" />
            </section>
          }

          @if (teacherTab() === 'calendar') {
            <section class="card">
              <div class="section-heading"><div><h2>Attendance calendar</h2><p class="muted small">Monthly view of recorded attendance.</p></div><input class="input month-input" type="month" [value]="month" (change)="setMonth($any($event.target).value)" /></div>
              <div class="calendar">
                @for (dayName of weekDays; track dayName) { <span class="weekday">{{ dayName }}</span> }
                @for (day of calendarDays(); track $index) {
                  @if (day.date) { <button type="button" class="calendar-day" [class]="day.css" [attr.aria-label]="day.label" (click)="day.record && (selectedRecord.set(day.record))">
                    <strong>{{ day.number }}</strong><small>{{ day.status }}</small>
                  </button> } @else { <span class="calendar-empty"></span> }
                }
              </div>
              <div class="calendar-legend"><span><i class="present"></i>Present</span><span><i class="late"></i>Late</span><span><i class="absent"></i>Absent</span></div>
            </section>
          }

          @if (teacherTab() === 'requests') {
            <div class="request-layout">
              <section class="card">
                <div class="section-heading"><div><h2>Raise attendance request</h2><p class="muted small">Teachers cannot directly edit attendance; an administrator reviews every request.</p></div></div>
                <form class="request-form" (ngSubmit)="submitRequest()">
                  <label>Attendance date<input class="input" type="date" name="requestDate" [(ngModel)]="requestDate" [max]="settings()?.today ?? ''" required /></label>
                  <label>Request type<select class="input" name="requestType" [(ngModel)]="requestType">
                    @for (type of correctionTypes; track type.value) { <option [value]="type.value">{{ type.label }}</option> }
                  </select></label>
                  <div class="form-grid">
                    <label>Requested IN time<input class="input" type="time" name="requestedIn" [(ngModel)]="requestedInTime" /></label>
                    <label>Requested OUT time<input class="input" type="time" name="requestedOut" [(ngModel)]="requestedOutTime" /></label>
                  </div>
                  <label>Reason<textarea class="input" name="reason" [(ngModel)]="requestReason" maxlength="500" required></textarea></label>
                  <label>Optional attachment<input class="input file-input" type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" (change)="chooseAttachment($event)" /></label>
                  @if (requestError()) { <p class="form-error" role="alert">{{ requestError() }}</p> }
                  <button class="btn primary" type="submit" [disabled]="requesting()">{{ requesting() ? 'Submitting…' : 'Submit request' }}</button>
                </form>
              </section>
              <section class="card">
                <div class="section-heading"><div><h2>My attendance requests</h2><p class="muted small">Track review status and administrator remarks.</p></div></div>
                <div class="request-list">
                  @for (request of correctionRows(); track request.id) {
                    <article class="request-item"><div class="request-top"><strong>{{ request.requestNumber }}</strong><app-badge [value]="request.status" /></div>
                      <p>{{ request.requestType.replaceAll('_', ' ') }} · {{ formatDate(request.attendanceDate) }}</p>
                      <small class="muted">IN {{ request.requestedInTime ?? '—' }} · OUT {{ request.requestedOutTime ?? '—' }}</small>
                      <p class="request-reason">{{ request.reason }}</p>
                      @if (request.attachmentUrl) { <button class="text-button" type="button" (click)="openAttachment(request)">Download attachment</button> }
                      @if (request.reviewNote) { <p class="review-note">Admin: {{ request.reviewNote }}</p> }
                    </article>
                  } @empty { <p class="empty-note">No attendance requests yet.</p> }
                </div>
                <app-pager [page]="correctionPage()" [size]="correctionSize()" [total]="correctionTotal()" [totalPages]="correctionPages()" (pageChange)="setCorrectionPage($event)" (sizeChange)="setCorrectionSize($event)" />
              </section>
            </div>
          }
        } @else if (loading()) { <p class="empty card">Loading teacher attendance…</p> }
      } @else {
        <nav class="tabs" aria-label="Administrator attendance sections">
          <button type="button" [class.active]="adminTab() === 'dashboard'" (click)="adminTab.set('dashboard')">Dashboard</button>
          <button type="button" [class.active]="adminTab() === 'records'" (click)="openAdminRecords()">Attendance records</button>
          <button type="button" [class.active]="adminTab() === 'requests'" (click)="openAdminRequests()">Correction approvals</button>
          <button type="button" [class.active]="adminTab() === 'reports'" (click)="adminTab.set('reports')">Reports</button>
        </nav>
        @if (adminTab() === 'dashboard') {
          <div class="admin-dashboard">
            <section class="card admin-summary">
              <div class="section-heading"><div><h2>Today's staff attendance</h2><p class="muted small">{{ formatDate(settings()?.today ?? null, 'long') }}</p></div><button class="btn primary" type="button" (click)="openAdminRecords()">View records</button></div>
              <div class="summary-metrics">
                <div><strong>{{ adminSummary()?.present ?? 0 }}</strong><span>Present</span></div>
                <div><strong>{{ adminSummary()?.late ?? 0 }}</strong><span>Late</span></div>
                <div><strong>{{ adminSummary()?.absent ?? 0 }}</strong><span>Absent / missing IN</span></div>
                <div><strong>{{ adminSummary()?.missingOut ?? 0 }}</strong><span>Missing OUT</span></div>
                <div><strong>{{ adminSummary()?.pendingCorrections ?? 0 }}</strong><span>Pending requests</span></div>
              </div>
            </section>
            <section class="card map-card">
              <div class="section-heading"><div><h2>Campus geofence</h2><p class="muted small">School radius: {{ settings()?.geofenceRadiusMeters ?? 'Not configured' }} m</p></div><a class="small" routerLink="/school">Manage shift and location</a></div>
              <app-google-map [latitude]="settings()?.campusLatitude ?? null" [longitude]="settings()?.campusLongitude ?? null" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="School campus geofence" />
            </section>
            <section class="card">
              <div class="section-heading"><div><h2>Manual attendance punch</h2><p class="muted small">Admin entry and geofence override require a reason and are audited.</p></div></div>
              <div class="admin-punch-form">
                <label>Teacher<select class="input" [(ngModel)]="adminTeacherId"><option [ngValue]="null">Select teacher</option>@for (teacher of teacherOptions(); track teacher.id) { <option [ngValue]="teacher.id">{{ teacher.name }} · {{ teacher.employeeCode }}</option> }</select></label>
                <label>Punch<select class="input" [(ngModel)]="adminPunchType"><option value="IN">IN</option><option value="OUT">OUT</option></select></label>
                <label>Date<input class="input" type="date" [(ngModel)]="adminPunchDate" /></label>
                <label>Time<input class="input" type="time" [(ngModel)]="adminPunchTime" /></label>
                <label>Latitude<input class="input" type="number" step="0.0000001" [(ngModel)]="adminLatitude" /></label>
                <label>Longitude<input class="input" type="number" step="0.0000001" [(ngModel)]="adminLongitude" /></label>
                <label class="wide-field">Reason<input class="input" [(ngModel)]="adminPunchReason" maxlength="500" /></label>
                <button class="btn primary" type="button" [disabled]="adminPunching()" (click)="submitAdminPunch()">{{ adminPunching() ? 'Saving…' : 'Record punch' }}</button>
              </div>
            </section>
          </div>
        }
        @if (adminTab() === 'records') {
          <section class="card">
            <div class="section-heading"><div><h2>Teacher attendance records</h2><p class="muted small">Search, filter and inspect each teacher's punch locations.</p></div></div>
            <div class="filter-row">
              <label>From <input class="input" type="date" [(ngModel)]="fromDate" (change)="loadRecords()" /></label>
              <label>To <input class="input" type="date" [(ngModel)]="toDate" (change)="loadRecords()" /></label>
              <label>Search <input class="input" type="search" [(ngModel)]="searchTerm" (input)="debouncedSearch()" placeholder="Teacher or employee ID" /></label>
              <label>Status<select class="input" [(ngModel)]="statusFilter" (change)="loadRecords()"><option value="">All statuses</option><option value="PRESENT">Present</option><option value="LATE">Late</option><option value="ABSENT">Absent</option></select></label>
              <button class="btn" type="button" (click)="setTodayFilter()">Today</button>
              <button class="btn" type="button" (click)="setMonthFilter()">This month</button>
            </div>
            <div class="table-wrap"><table class="table attendance-table">
              <thead><tr><th>Teacher</th><th>Date</th><th>IN / OUT</th><th>Shift</th><th>Location</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                @for (r of records(); track r.id) {
                  <tr><td><strong>{{ r.teacherName }}</strong><small class="muted">{{ r.employeeCode }}</small></td>
                    <td>{{ formatDate(r.attendanceDate) }}</td><td>{{ formatTime(r.inAt) }} / {{ formatTime(r.outAt) }}</td>
                    <td>{{ shiftLabel() }}</td><td>{{ hasLocation(r) ? 'GPS saved' : 'Manual / no GPS' }}</td>
                    <td><app-badge [value]="recordStatus(r)" />@if (r.inAt && !r.outAt) { <small class="missing-label">Missing OUT</small> }</td>
                    <td><button class="btn sm" type="button" (click)="selectedRecord.set(r)">Details / map</button></td></tr>
                } @empty { <tr><td colspan="7" class="empty">No teacher attendance records for this period.</td></tr> }
              </tbody>
            </table></div>
            <app-pager [page]="recordPage()" [size]="recordSize()" [total]="recordTotal()" [totalPages]="recordPages()" (pageChange)="setRecordPage($event)" (sizeChange)="setRecordSize($event)" />
          </section>
        }
        @if (adminTab() === 'requests') {
          <section class="card">
            <div class="section-heading"><div><h2>Correction approval queue</h2><p class="muted small">Approved requests update attendance through the audited service.</p></div>
              <select class="input status-select" [(ngModel)]="correctionStatusFilter" (change)="loadCorrections()"><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select>
            </div>
            <div class="request-list">
              @for (request of correctionRows(); track request.id) {
                <article class="request-item admin-request">
                  <div class="request-top"><strong>{{ request.requestNumber }} · {{ request.teacherName }} ({{ request.employeeCode }})</strong><app-badge [value]="request.status" /></div>
                  <p>{{ request.requestType.replaceAll('_', ' ') }} · {{ formatDate(request.attendanceDate) }}</p>
                  <small class="muted">Requested IN {{ request.requestedInTime ?? '—' }} · OUT {{ request.requestedOutTime ?? '—' }}</small>
                  <p class="request-reason">{{ request.reason }}</p>
                  @if (request.attachmentUrl) { <button class="text-button" type="button" (click)="openAttachment(request)">Download attachment</button> }
                  @if (request.reviewNote) { <p class="review-note">Admin: {{ request.reviewNote }}</p> }
                  @if (request.status === 'PENDING') {
                    <div class="review-controls"><input class="input" [value]="reviewNotes()[request.id] ?? ''" (input)="setReviewNote(request.id, $any($event.target).value)" placeholder="Optional administrator remark" maxlength="500" />
                      <button class="btn approve" type="button" (click)="review(request, 'APPROVED')">Approve</button>
                      <button class="btn reject" type="button" (click)="review(request, 'REJECTED')">Reject</button></div>
                  }
                </article>
              } @empty { <p class="empty-note">No {{ correctionStatusFilter.toLowerCase() }} correction requests.</p> }
            </div>
            <app-pager [page]="correctionPage()" [size]="correctionSize()" [total]="correctionTotal()" [totalPages]="correctionPages()" (pageChange)="setCorrectionPage($event)" (sizeChange)="setCorrectionSize($event)" />
          </section>
        }
        @if (adminTab() === 'reports') {
          <section class="card">
            <div class="section-heading"><div><h2>Attendance reports</h2><p class="muted small">Choose a daily, weekly or monthly period; export Excel or PDF.</p></div></div>
            <div class="filter-row report-filters">
              <label>Period<select class="input" [(ngModel)]="reportPreset" (change)="applyReportPreset()"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Custom range</option></select></label>
              <label>From<input class="input" type="date" [(ngModel)]="reportFrom" /></label>
              <label>To<input class="input" type="date" [(ngModel)]="reportTo" /></label>
              <button class="btn primary" type="button" [disabled]="exporting()" (click)="exportReport('xlsx')">Excel (.xlsx)</button>
              <button class="btn" type="button" [disabled]="exporting()" (click)="exportReport('pdf')">PDF</button>
            </div>
          </section>
        }
      }

      @if (selectedRecord(); as record) {
        <app-modal title="Attendance details" [wide]="true" (closed)="selectedRecord.set(null)">
          <div class="detail-grid">
            <p><span>Teacher</span><strong>{{ record.teacherName }} · {{ record.employeeCode }}</strong></p>
            <p><span>Date</span><strong>{{ formatDate(record.attendanceDate, 'long') }}</strong></p>
            <p><span>Status</span><app-badge [value]="recordStatus(record)" /></p>
            <p><span>Working hours</span><strong>{{ workedHours(record.workedMinutes) }}</strong></p>
            <p><span>IN / OUT</span><strong>{{ formatTime(record.inAt) }} / {{ formatTime(record.outAt) }}</strong></p>
            @if (record.inOverrideReason) { <p><span>IN override</span><strong>{{ record.inOverrideReason }}</strong></p> }
            @if (record.outOverrideReason) { <p><span>OUT override</span><strong>{{ record.outOverrideReason }}</strong></p> }
          </div>
          <div class="detail-maps">
            @if (record.inLatitude !== null) { <div><h3>IN location</h3><app-google-map [latitude]="record.inLatitude" [longitude]="record.inLongitude" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="Attendance IN location" /></div> }
            @if (record.outLatitude !== null) { <div><h3>OUT location</h3><app-google-map [latitude]="record.outLatitude" [longitude]="record.outLongitude" [apiKey]="settings()?.googleMapsApiKey ?? ''" title="Attendance OUT location" /></div> }
            @if (record.inLatitude === null && record.outLatitude === null) { <p class="empty-note">No GPS coordinates are associated with this attendance record.</p> }
          </div>
        </app-modal>
      }
    </div>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .teacher-attendance-page { max-width: none; }
    .timezone-chip { padding: 5px 9px; border: 1px solid var(--color-border); border-radius: var(--radius-pill); color: var(--color-text-secondary); font-size: .75rem; }
    .teacher-identity { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; }
    .identity-main { min-width: 0; flex: 1; }
    .identity-main h2 { font-size: 1.1rem; }
    .identity-main p { margin-top: 2px; }
    .eyebrow { color: var(--color-text-secondary); font-size: .68rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .identity-date { display: grid; gap: 2px; text-align: right; }
    .identity-date span { color: var(--color-text-secondary); font-size: .7rem; }
    .identity-date strong { color: var(--color-primary); font-size: .85rem; }
    .tabs { display: flex; gap: 4px; overflow-x: auto; margin: 0 0 12px; border-bottom: 1px solid var(--color-border); }
    .tabs button { flex: 0 0 auto; padding: 10px 13px; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--color-text-secondary); cursor: pointer; font: inherit; font-size: .85rem; }
    .tabs button.active { border-bottom-color: var(--color-accent); color: var(--color-primary); font-weight: 700; }
    .teacher-dashboard { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
    .punch-card { grid-row: span 2; }
    .section-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
    .section-heading h2 { font-size: 1.05rem; }
    .section-heading p { margin-top: 2px; }
    .punch-times, .summary-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .punch-time, .summary-metrics > div { display: grid; align-content: center; gap: 4px; min-height: 70px; padding: 10px; border: 1px solid var(--color-border-light); border-radius: var(--radius-md); background: var(--color-surface-secondary); }
    .punch-time span, .summary-metrics span { color: var(--color-text-secondary); font-size: .72rem; }
    .punch-time strong, .summary-metrics strong { color: var(--color-primary); font-size: 1.05rem; }
    .punch-actions { display: flex; gap: 10px; margin-top: 14px; }
    .punch-actions .btn { flex: 1; min-height: 48px; color: #fff; font-weight: 700; }
    .punch-in { border-color: #16834b; background: #16834b; }
    .punch-out { border-color: #c63e46; background: #c63e46; }
    .punch-in:hover, .punch-out:hover { filter: brightness(.94); }
    .setup-hint { margin-top: 10px; }
    .month-summary { grid-column: 1 / -1; }
    .month-input { max-width: 170px; }
    .summary-metrics { grid-template-columns: repeat(5, minmax(0, 1fr)); }
    .map-card, .location-card { min-width: 0; }
    .empty-note { display: grid; min-height: 92px; place-items: center; border: 1px dashed var(--color-border); border-radius: var(--radius-md); color: var(--color-text-secondary); text-align: center; }
    .filter-row { display: flex; align-items: end; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
    .filter-row label, .request-form label, .admin-punch-form label { display: grid; flex: 1 1 150px; gap: 4px; color: var(--color-text-secondary); font-size: .75rem; font-weight: 600; }
    .filter-row .input, .request-form .input, .admin-punch-form .input { min-width: 0; }
    .attendance-table td small { display: block; margin-top: 2px; }
    .status-select { width: auto; min-width: 140px; }
    .request-layout { display: grid; grid-template-columns: minmax(280px, .8fr) minmax(0, 1.2fr); gap: 12px; align-items: start; }
    .request-form { display: grid; gap: 12px; }
    .request-form textarea { min-height: 86px; resize: vertical; }
    .file-input { padding: 7px; }
    .request-item { padding: 12px 0; border-bottom: 1px solid var(--color-border-light); }
    .request-item:first-child { padding-top: 0; }
    .request-item:last-child { border-bottom: 0; }
    .request-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .request-item > p { margin-top: 5px; }
    .request-reason { color: var(--color-text-primary); font-size: .86rem; }
    .review-note { padding: 8px; border-radius: var(--radius-sm); background: var(--color-info-soft); color: var(--color-info-strong); font-size: .82rem; }
    .text-button { padding: 2px 0; border: 0; background: none; color: var(--color-secondary); cursor: pointer; font: inherit; font-size: .8rem; text-decoration: underline; }
    .admin-dashboard { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(280px, .7fr); gap: 12px; align-items: start; }
    .admin-summary { grid-column: 1 / -1; }
    .admin-summary .summary-metrics { grid-template-columns: repeat(5, minmax(0, 1fr)); }
    .admin-punch-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; align-items: end; }
    .wide-field { grid-column: span 2; }
    .missing-label { color: var(--color-danger-strong); font-weight: 650; }
    .admin-request { padding: 16px 0; }
    .review-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; margin-top: 10px; }
    .approve { border-color: #a7dfbd; background: #e8f6ef; color: #116b48; }
    .reject { border-color: #efb5b5; background: #fcecec; color: #a63737; }
    .report-filters { align-items: end; }
    .report-filters .btn { flex: 0 0 auto; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .detail-grid p { display: grid; gap: 2px; }
    .detail-grid p > span { color: var(--color-text-secondary); font-size: .74rem; }
    .detail-maps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
    .detail-maps h3 { margin-bottom: 7px; font-size: .9rem; }
    .calendar { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
    .weekday { padding: 6px; color: var(--color-text-secondary); font-size: .72rem; font-weight: 700; text-align: center; }
    .calendar-day { display: grid; min-height: 66px; align-content: center; justify-items: center; gap: 3px; border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--color-surface); color: var(--color-text-primary); cursor: pointer; }
    .calendar-day small { font-size: .63rem; }
    .calendar-day.present { border-color: #b8e3ce; background: #e8f6ef; color: #116b48; }
    .calendar-day.late { border-color: #f1d6a9; background: #fff5e5; color: #85500b; }
    .calendar-day.absent { border-color: #e8b4b4; background: #fcecec; color: #a63737; }
    .calendar-legend { display: flex; gap: 16px; margin-top: 12px; color: var(--color-text-secondary); font-size: .75rem; }
    .calendar-legend span { display: flex; align-items: center; gap: 5px; }
    .calendar-legend i { width: 9px; height: 9px; border-radius: 50%; }
    .calendar-legend .present { background: #16a36a; } .calendar-legend .late { background: #e9a23b; } .calendar-legend .absent { background: #dc5555; }
    .form-error { color: var(--color-danger-strong); font-size: .82rem; }
    @media (max-width: 900px) {
      .teacher-dashboard, .request-layout, .admin-dashboard { grid-template-columns: minmax(0, 1fr); }
      .punch-card, .month-summary, .admin-summary { grid-row: auto; grid-column: auto; }
      .admin-summary .summary-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .request-layout > .card { min-width: 0; }
    }
    @media (max-width: 600px) {
      .teacher-identity { align-items: flex-start; }
      .identity-date { display: none; }
      .punch-actions { flex-direction: column; }
      .punch-times, .summary-metrics, .admin-summary .summary-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .filter-row { align-items: stretch; }
      .filter-row label { flex-basis: calc(50% - 8px); }
      .admin-punch-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .wide-field { grid-column: 1 / -1; }
      .review-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .review-controls .input { grid-column: 1 / -1; }
      .detail-maps { grid-template-columns: minmax(0, 1fr); }
      .calendar-day { min-height: 52px; }
      .calendar-day small { font-size: .56rem; }
      .attendance-table { min-width: 760px; }
    }
  `],
})
export class TeacherAttendanceComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly correctionTypes = CORRECTION_TYPES;
  readonly weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly settings = signal<AttendanceSettings | null>(null);
  readonly profile = signal<any | null>(null);
  readonly todayRecord = signal<AttendanceRecord | null>(null);
  readonly monthly = signal<any | null>(null);
  readonly adminSummary = signal<any | null>(null);
  readonly teacherOptions = signal<any[]>([]);
  readonly records = signal<AttendanceRecord[]>([]);
  readonly correctionRows = signal<CorrectionRecord[]>([]);
  readonly selectedRecord = signal<AttendanceRecord | null>(null);
  readonly recordPage = signal(0);
  readonly recordSize = signal(10);
  readonly recordTotal = signal(0);
  readonly recordPages = signal(0);
  readonly correctionPage = signal(0);
  readonly correctionSize = signal(5);
  readonly correctionTotal = signal(0);
  readonly correctionPages = signal(0);
  readonly teacherTab = signal<'today' | 'history' | 'calendar' | 'requests'>('today');
  readonly adminTab = signal<'dashboard' | 'records' | 'requests' | 'reports'>('dashboard');
  readonly punching = signal(false);
  readonly punchError = signal<string | null>(null);
  readonly requesting = signal(false);
  readonly requestError = signal<string | null>(null);
  readonly adminPunching = signal(false);
  readonly exporting = signal(false);
  readonly reviewNotes = signal<Record<number, string>>({});
  readonly calendarRecords = signal<AttendanceRecord[]>([]);
  readonly calendarDays = computed(() => this.makeCalendar());

  month = '';
  fromDate = '';
  toDate = '';
  searchTerm = '';
  statusFilter = '';
  correctionStatusFilter: CorrectionStatus = 'PENDING';
  requestDate = '';
  requestType: CorrectionType = 'MISSED_IN';
  requestedInTime = '';
  requestedOutTime = '';
  requestReason = '';
  attachment: File | null = null;
  reportPreset = 'monthly';
  reportFrom = '';
  reportTo = '';
  adminTeacherId: number | null = null;
  adminPunchType: PunchType = 'IN';
  adminPunchDate = '';
  adminPunchTime = '';
  adminLatitude: number | null = null;
  adminLongitude: number | null = null;
  adminPunchReason = '';
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.api.get<AttendanceSettings>('/teacher-attendance/settings').subscribe({
      next: settings => {
        this.settings.set(settings);
        this.month = settings.today.slice(0, 7);
        this.fromDate = `${this.month}-01`;
        this.toDate = settings.today;
        this.requestDate = settings.today;
        this.adminPunchDate = settings.today;
        this.reportFrom = `${this.month}-01`;
        this.reportTo = settings.today;
        this.loadRoleData();
      },
      error: error => {
        const message = errorMessage(error);
        this.loadError.set(message);
        this.toast.error(message);
        this.loading.set(false);
      },
    });
  }

  canPunch(): boolean {
    const settings = this.settings();
    return !!settings?.shiftStart && !!settings.shiftEnd
      && settings.campusLatitude !== null && settings.campusLatitude !== undefined
      && settings.campusLongitude !== null && settings.campusLongitude !== undefined
      && !!settings.geofenceRadiusMeters;
  }

  shiftLabel(): string {
    const settings = this.settings();
    return settings?.shiftStart && settings.shiftEnd
      ? `${settings.shiftStart.slice(0, 5)} – ${settings.shiftEnd.slice(0, 5)} · ${settings.shiftGraceMinutes} min grace`
      : 'School shift is not configured';
  }

  recordStatus(record: AttendanceRecord): string {
    return record.inAt && !record.outAt ? 'MISSING OUT' : record.status;
  }

  workedHours(minutes: number): string {
    if (!minutes) return '—';
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return `${hours}h ${String(remaining).padStart(2, '0')}m`;
  }

  hasLocation(record: AttendanceRecord): boolean {
    return record.inLatitude !== null || record.outLatitude !== null;
  }

  formatDate(value: string | null, style: 'short' | 'long' = 'short'): string {
    if (!value) return '—';
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    if (!year || !month || !day) return value;
    return new Intl.DateTimeFormat(undefined, style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(year, month - 1, day));
  }

  formatTime(value: string | null): string {
    if (!value) return '—';
    const time = value.includes('T') ? value.slice(11, 16) : value.slice(0, 5);
    const [hour, minute] = time.split(':').map(Number);
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) return value;
    return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
  }

  async punch(type: PunchType) {
    this.punching.set(true);
    this.punchError.set(null);
    try {
      const location = await this.currentLocation();
      this.api.post<AttendanceRecord>(`/teacher-attendance/me/${type.toLowerCase()}`, location).subscribe({
        next: response => {
          if (response.data) this.todayRecord.set(response.data);
          this.toast.ok(response.message);
          this.punching.set(false);
          this.loadMonthly();
          this.loadRecords();
        },
        error: error => { this.punchError.set(errorMessage(error)); this.punching.set(false); },
      });
    } catch (error) {
      this.punchError.set(error instanceof Error ? error.message : 'Could not capture your location.');
      this.punching.set(false);
    }
  }

  openTeacherHistory() { this.teacherTab.set('history'); this.setMonthFilter(); }
  openTeacherCalendar() { this.teacherTab.set('calendar'); this.loadCalendar(); }
  openTeacherRequests() { this.teacherTab.set('requests'); this.loadCorrections(); }
  openAdminRecords() {
    this.adminTab.set('records');
    this.setTodayFilter();
    this.loadRecords();
  }
  openAdminRequests() { this.adminTab.set('requests'); this.loadCorrections(); }

  setTodayFilter() {
    const today = this.settings()?.today ?? '';
    this.fromDate = today;
    this.toDate = today;
    this.recordPage.set(0);
    this.loadRecords();
  }

  setMonthFilter() {
    this.fromDate = `${this.month}-01`;
    this.toDate = this.settings()?.today ?? '';
    this.recordPage.set(0);
    this.loadRecords();
  }

  setMonth(value: string) {
    if (!value) return;
    this.month = value;
    this.loadMonthly();
    if (this.teacherTab() === 'calendar') this.loadCalendar();
    if (this.teacherTab() === 'history') this.setMonthFilter();
  }

  setRecordPage(page: number) { this.recordPage.set(page); this.loadRecords(); }
  setRecordSize(size: number) { this.recordSize.set(size); this.recordPage.set(0); this.loadRecords(); }
  setCorrectionPage(page: number) { this.correctionPage.set(page); this.loadCorrections(); }
  setCorrectionSize(size: number) { this.correctionSize.set(size); this.correctionPage.set(0); this.loadCorrections(); }

  debouncedSearch() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.recordPage.set(0); this.loadRecords(); }, 300);
  }

  chooseAttachment(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (file && file.size > 10 * 1024 * 1024) {
      this.requestError.set('Attachment must be 10 MB or smaller.');
      this.attachment = null;
      return;
    }
    this.requestError.set(null);
    this.attachment = file;
  }

  submitRequest() {
    this.requestError.set(null);
    if (!this.requestDate || !this.requestReason.trim()) {
      this.requestError.set('Attendance date and reason are required.');
      return;
    }
    const hasIn = !!this.requestedInTime;
    const hasOut = !!this.requestedOutTime;
    if ((this.requestType === 'MISSED_IN' && !hasIn) || (this.requestType === 'MISSED_OUT' && !hasOut) || (!hasIn && !hasOut)) {
      this.requestError.set('Enter the requested IN or OUT time for this correction.');
      return;
    }
    if (hasIn && hasOut && this.requestedOutTime <= this.requestedInTime) {
      this.requestError.set('Requested OUT time must be later than requested IN time.');
      return;
    }
    const form = new FormData();
    form.append('request', new Blob([JSON.stringify({
      attendanceDate: this.requestDate,
      requestType: this.requestType,
      requestedInTime: this.requestedInTime || null,
      requestedOutTime: this.requestedOutTime || null,
      reason: this.requestReason.trim(),
    })], { type: 'application/json' }));
    if (this.attachment) form.append('attachment', this.attachment);
    this.requesting.set(true);
    this.api.postMultipart<CorrectionRecord>('/teacher-attendance/me/corrections', form).subscribe({
      next: response => {
        this.toast.ok(response.message);
        this.requesting.set(false);
        this.requestReason = '';
        this.requestedInTime = '';
        this.requestedOutTime = '';
        this.attachment = null;
        this.loadCorrections();
      },
      error: error => { this.requestError.set(errorMessage(error)); this.requesting.set(false); },
    });
  }

  review(request: CorrectionRecord, status: 'APPROVED' | 'REJECTED') {
    this.api.post<CorrectionRecord>(`/teacher-attendance/corrections/${request.id}/decision`, {
      status, reviewNote: this.reviewNotes()[request.id] ?? '',
    }).subscribe({
      next: response => { this.toast.ok(response.message); this.loadCorrections(); this.loadAdminSummary(); },
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  setReviewNote(id: number, note: string) { this.reviewNotes.update(current => ({ ...current, [id]: note })); }

  openAttachment(request: CorrectionRecord) {
    if (request.attachmentUrl) downloadFile(this.api, request.attachmentUrl, request.requestNumber);
  }

  async submitAdminPunch() {
    if (!this.adminTeacherId || !this.adminPunchDate || !this.adminPunchTime || !this.adminPunchReason.trim()
        || this.adminLatitude === null || this.adminLongitude === null) {
      this.toast.error('Complete the teacher, date, time, coordinates and reason.');
      return;
    }
    this.adminPunching.set(true);
    this.api.post<AttendanceRecord>('/teacher-attendance/admin/punch', {
      teacherId: this.adminTeacherId, punchType: this.adminPunchType,
      attendanceDate: this.adminPunchDate, punchTime: this.adminPunchTime,
      latitude: this.adminLatitude, longitude: this.adminLongitude, accuracyMeters: 0,
      reason: this.adminPunchReason.trim(),
    }).subscribe({
      next: response => {
        this.toast.ok(response.message);
        this.adminPunching.set(false);
        this.loadAdminSummary();
      },
      error: error => { this.toast.error(errorMessage(error)); this.adminPunching.set(false); },
    });
  }

  applyReportPreset() {
    const today = this.settings()?.today ?? '';
    if (this.reportPreset === 'daily') this.reportFrom = this.reportTo = today;
    else if (this.reportPreset === 'weekly') {
      const d = new Date(`${today}T12:00:00`);
      d.setDate(d.getDate() - 6);
      this.reportFrom = d.toISOString().slice(0, 10);
      this.reportTo = today;
    } else if (this.reportPreset === 'monthly') {
      this.reportFrom = `${today.slice(0, 7)}-01`;
      this.reportTo = today;
    }
  }

  exportReport(format: 'xlsx' | 'pdf') {
    if (!this.reportFrom || !this.reportTo || this.reportTo < this.reportFrom) {
      this.toast.error('Choose a valid report date range.');
      return;
    }
    this.exporting.set(true);
    this.api.blob(`/teacher-attendance/reports?fromDate=${this.reportFrom}&toDate=${this.reportTo}&format=${format}`).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `teacher-attendance.${format}`;
        link.click();
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: error => { this.toast.error(errorMessage(error)); this.exporting.set(false); },
    });
  }

  private loadRoleData() {
    if (this.auth.has('TEACHER')) {
      this.api.get<any>('/teachers/me').subscribe({
        next: profile => { this.profile.set(profile); this.loading.set(false); },
        error: error => {
          const message = errorMessage(error);
          this.loadError.set(message);
          this.toast.error(message);
          this.loading.set(false);
        },
      });
      this.api.get<AttendanceRecord>('/teacher-attendance/me/today').subscribe({ next: record => this.todayRecord.set(record), error: error => this.toast.error(errorMessage(error)) });
      this.loadMonthly();
      this.loadCorrections();
    } else {
      this.api.get<any>('/teacher-attendance/admin/summary').subscribe({ next: summary => this.adminSummary.set(summary), error: error => this.toast.error(errorMessage(error)) });
      this.api.get<any[]>('/teachers/options').subscribe({ next: options => this.teacherOptions.set(options), error: error => this.toast.error(errorMessage(error)) });
      this.loading.set(false);
    }
  }

  private loadMonthly() {
    if (!this.month) return;
    const [year, month] = this.month.split('-').map(Number);
    this.api.get<any>('/teacher-attendance/me/monthly-summary', { year, month }).subscribe({
      next: summary => this.monthly.set(summary),
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  private loadRecords() {
    if (!this.fromDate || !this.toDate || this.toDate < this.fromDate) return;
    const path = this.auth.has('ADMIN') ? '/teacher-attendance' : '/teacher-attendance/me';
    this.api.page<AttendanceRecord>(path, {
      fromDate: this.fromDate, toDate: this.toDate,
      page: this.recordPage(), size: this.recordSize(),
      search: this.auth.has('ADMIN') ? this.searchTerm.trim() : undefined,
      status: this.auth.has('ADMIN') ? this.statusFilter : undefined,
    }).subscribe({
      next: (result: Page<AttendanceRecord>) => {
        this.records.set(result.content);
        this.recordTotal.set(result.totalElements);
        this.recordPages.set(result.totalPages);
      },
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  private loadCorrections() {
    if (!this.auth.has('ADMIN') && !this.auth.has('TEACHER')) return;
    const path = this.auth.has('ADMIN') ? '/teacher-attendance/corrections' : '/teacher-attendance/me/corrections';
    this.api.page<CorrectionRecord>(path, {
      page: this.correctionPage(), size: this.correctionSize(),
      status: this.auth.has('ADMIN') ? this.correctionStatusFilter : undefined,
    }).subscribe({
      next: (result: Page<CorrectionRecord>) => {
        this.correctionRows.set(result.content);
        this.correctionTotal.set(result.totalElements);
        this.correctionPages.set(result.totalPages);
      },
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  private loadAdminSummary() {
    this.api.get<any>('/teacher-attendance/admin/summary').subscribe({
      next: summary => this.adminSummary.set(summary),
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  private loadCalendar() {
    if (!this.month) return;
    const [year, month] = this.month.split('-').map(Number);
    const last = new Date(year, month, 0).getDate();
    this.api.page<AttendanceRecord>('/teacher-attendance/me', {
      fromDate: `${this.month}-01`, toDate: `${this.month}-${String(last).padStart(2, '0')}`,
      page: 0, size: 100,
    }).subscribe({
      next: result => this.calendarRecords.set(result.content),
      error: error => this.toast.error(errorMessage(error)),
    });
  }

  private makeCalendar() {
    if (!this.month) return [];
    const [year, month] = this.month.split('-').map(Number);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const totalDays = new Date(year, month, 0).getDate();
    const byDate = new Map(this.calendarRecords().map(record => [record.attendanceDate, record]));
    const days: { date: string | null; number: number | null; status: string; css: string; label: string; record?: AttendanceRecord }[] = [];
    for (let i = 0; i < firstWeekday; i++) days.push({ date: null, number: null, status: '', css: '', label: '' });
    for (let day = 1; day <= totalDays; day++) {
      const date = `${this.month}-${String(day).padStart(2, '0')}`;
      const record = byDate.get(date);
      const status = record ? this.recordStatus(record) : '';
      days.push({
        date, number: day, status,
        css: record?.status === 'PRESENT' ? 'present' : record?.status === 'LATE' ? 'late' : record?.status === 'ABSENT' ? 'absent' : '',
        label: `${date}${status ? `, ${status}` : ', no record'}`,
        record,
      });
    }
    return days;
  }

  private async currentLocation(): Promise<{ latitude: number; longitude: number; accuracyMeters: number }> {
    if (!navigator.geolocation) throw new Error('This browser does not support GPS location.');
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        position => resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
        }),
        error => reject(new Error(error.code === error.PERMISSION_DENIED
          ? 'Location permission is required to punch attendance.'
          : 'Unable to determine your location. Please try again.')),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
  }
}
