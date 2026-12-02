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
  templateUrl: './teacher-attendance.component.html',
  styleUrl: './teacher-attendance.component.css'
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
