import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { LookupService } from '../../core/lookup.service';
import { Option } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { PagerComponent } from '../../shared/pager.component';
import { ProfilePhotoComponent } from '../../shared/profile-photo.component';
import { todayIso } from '../../shared/format';

type Choice = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE';
type Status = Choice | 'LATE';
interface Row { studentId: number; name: string; rollNumber: number | null; status: Status | null; remarks: string | null; hasPhoto: boolean; }
interface RosterSummary { total: number; present: number; absent: number; late: number; halfDay: number; leave: number; unmarked: number; }
interface RosterPage { content: Row[]; page: number; size: number; totalElements: number; totalPages: number; summary: RosterSummary; }
interface AttendanceEdit { status: Choice; remarks: string | null; previousStatus: Status | null; }
interface TeacherScope {
  classSections: { classId: number; className: string; sectionId: number; sectionName: string }[];
}
const CHOICES: { v: Choice; label: string }[] = [
  { v: 'PRESENT', label: 'Present' }, { v: 'ABSENT', label: 'Absent' },
  { v: 'HALF_DAY', label: 'Half day' }, { v: 'LEAVE', label: 'Leave' },
];

@Component({
  selector: 'app-attendance',
  imports: [DatePipe, BadgeComponent, PagerComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page attendance-page">
      <header class="page-head attendance-heading"><div><h1>Attendance</h1>
        <p class="muted">{{ staff() ? 'Choose a class and date, then record each student’s attendance.' : 'Daily attendance and your monthly summary.' }}</p></div></header>

      @if (staff()) {
        <section class="card attendance-filters" aria-label="Attendance filters">
          <div class="filter-field">
            <label for="attendance-class">Class</label>
            <select id="attendance-class" class="input" [value]="classId() ?? ''" (change)="setClass($any($event.target).value)">
              <option value="">Choose a class</option>@for (c of classOptions(); track c.id) { <option [value]="c.id">Class {{ c.label }}</option> }
            </select>
          </div>
          <div class="filter-field">
            <label for="attendance-section">Section</label>
            <select id="attendance-section" class="input" [value]="sectionId() ?? ''" [disabled]="!classId()" (change)="setSection($any($event.target).value)">
              <option value="">Choose a section</option>@for (s of sectionOptions(); track s.id) { <option [value]="s.id">{{ s.label }}</option> }
            </select>
          </div>
          <div class="filter-field">
            <label for="attendance-date">Attendance date</label>
            <input id="attendance-date" class="input" type="date" [value]="date()" [max]="today" (change)="setDate($any($event.target).value)" />
          </div>
        </section>

        @if (rosterSummary().total > 0) {
          <section class="attendance-card">
            <div class="attendance-toolbar">
              <div class="attendance-summary" aria-label="Attendance totals">
                <span class="summary-item present"><strong>{{ counts().PRESENT }}</strong><span>Present</span></span>
                <span class="summary-item absent"><strong>{{ counts().ABSENT }}</strong><span>Absent</span></span>
                <span class="summary-item half-day"><strong>{{ counts().HALF_DAY }}</strong><span>Half day</span></span>
                <span class="summary-item leave"><strong>{{ counts().LEAVE }}</strong><span>Leave</span></span>
              </div>
              <div class="attendance-actions">
                <button class="btn" type="button" [disabled]="loading()" (click)="markAll()">All present</button>
                <button class="btn primary save-btn" type="button" [disabled]="saving() || loading() || !hasChanges()" (click)="save()">{{ saving() ? 'Saving…' : 'Save attendance' }}</button>
              </div>
            </div>

            <div class="roster-heading">
              <div>
                <h2>Student roster</h2>
                <p class="muted small">{{ total() }} matching students · {{ rosterSummary().total }} in class</p>
              </div>
              <input class="input roster-search" type="search" aria-label="Search students" placeholder="Search by name or roll number" [value]="searchTerm()" (input)="setSearch($any($event.target).value)" />
            </div>

            <div class="student-list">
              @for (r of visibleRows(); track r.studentId) {
                <div class="student-row">
                  <div class="student-info">
                    <span class="student-roll">{{ r.rollNumber ?? '—' }}</span>
                    <app-profile-photo resourcePath="/students" [recordId]="r.studentId" [hasPhoto]="r.hasPhoto" [name]="r.name" />
                    <span class="student-name">{{ r.name }}</span>
                    @if (isLegacyLate(r)) { <app-badge value="LATE" /> }
                    @else if (isUnmarked(r)) { <app-badge value="UNMARKED" /> }
                  </div>
                  <div class="student-status" role="group" [attr.aria-label]="'Attendance for ' + r.name">
                    @for (c of choices; track c.v) {
                      <button type="button" class="status-btn" [class.active]="eff(r) === c.v" [class.present]="c.v === 'PRESENT'" [class.absent]="c.v === 'ABSENT'" [class.half-day]="c.v === 'HALF_DAY'" [class.leave]="c.v === 'LEAVE'" [attr.aria-pressed]="eff(r) === c.v" (click)="set(r, c.v)">{{ c.label }}</button>
                    }
                  </div>
                </div>
              } @empty {
                <p class="empty roster-empty">{{ searchTerm() ? 'No students match your search.' : 'No active students in this section.' }}</p>
              }
            </div>
            <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="totalPages()"
              (pageChange)="setPage($event)" (sizeChange)="setSize($event)" />
          </section>
        } @else if (loading()) { <p class="empty card attendance-empty">Loading students…</p> }
        @else { <p class="empty card attendance-empty">{{ classId() && sectionId() ? 'No active students in this section.' : 'Choose a class and section to view the student roster.' }}</p> }
      } @else {
        <section class="card attendance-month-filter"><label class="small muted" for="mo">Month</label>
          <input id="mo" class="input" type="month" [value]="month()" [max]="today.slice(0, 7)" (change)="setMonth($any($event.target).value)" /></section>
        @if (mine(); as m) {
          <div class="grid c4">
            <div class="card stat"><span class="label">Attendance</span><span class="value">{{ m.summary.total > m.summary.leave ? m.summary.percentage + '%' : '—' }}</span></div>
            <div class="card stat"><span class="label">Present</span><span class="value">{{ m.summary.present }}</span></div>
            <div class="card stat"><span class="label">Absent</span><span class="value">{{ m.summary.absent }}</span></div>
            <div class="card stat"><span class="label">Late / half day / leave</span><span class="value">{{ m.summary.late }} / {{ m.summary.halfDay }} / {{ m.summary.leave }}</span></div>
          </div>
          <section class="card flush top">
            @for (r of m.records; track r.date) { <div class="list-item pad"><span>{{ r.date | date: 'EEE, d MMM' }}</span><span>{{ r.remarks }} <app-badge [value]="r.status" /></span></div> }
            @empty { <p class="empty">No attendance recorded for this month.</p> }
          </section>
        }
      }
    </div>`,
  styles: [`
    .attendance-page { --attendance-shadow: 0 5px 18px rgba(23, 58, 99, .06); }
    .attendance-heading { margin-bottom: 20px; }
    .attendance-heading p { margin-top: 5px; }
    .attendance-filters { display: grid; grid-template-columns: 1.1fr 1fr 1fr; gap: 16px; margin-bottom: 20px; padding: 18px; border-radius: 14px; box-shadow: var(--attendance-shadow); }
    .filter-field { display: grid; gap: 6px; min-width: 0; }
    .filter-field label { color: var(--text-2); font-size: .82rem; font-weight: 600; }
    .filter-field .input { min-height: 46px; }
    .filter-field select:disabled { background: #F5F7FA; color: #98A2B3; cursor: not-allowed; }
    .attendance-card { overflow: visible; border: 1px solid var(--border); border-radius: 14px; background: #fff; box-shadow: var(--attendance-shadow); }
    .attendance-toolbar { position: sticky; top: calc(var(--header-h) + 8px); z-index: 4; display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 14px 18px; border-radius: 14px 14px 0 0; border-bottom: 1px solid var(--border); background: rgba(255, 255, 255, .97); backdrop-filter: blur(8px); }
    .attendance-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 20px; }
    .summary-item { display: inline-flex; align-items: baseline; gap: 7px; color: var(--text-2); font-size: .82rem; font-weight: 600; white-space: nowrap; }
    .summary-item strong { font-size: 1.05rem; }
    .summary-item.present { color: #15803D; } .summary-item.absent { color: #B91C1C; }
    .summary-item.half-day { color: #B45309; } .summary-item.leave { color: #7E22CE; }
    .attendance-actions { display: flex; flex: 0 0 auto; gap: 9px; }
    .attendance-actions .btn { min-height: 42px; }
    .attendance-actions .save-btn { min-width: 148px; }
    .roster-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 18px 12px; }
    .roster-heading h2 { font-size: 1.08rem; }
    .roster-heading p { margin-top: 3px; }
    .roster-search { width: min(100%, 320px); min-height: 42px; }
    .student-list { max-height: min(64vh, 720px); overflow: auto; overscroll-behavior: contain; border-radius: 0 0 14px 14px; }
    .student-row { display: grid; grid-template-columns: minmax(180px, 1fr) auto; align-items: center; gap: 18px; min-height: 72px; padding: 12px 18px; border-top: 1px solid #EDF1F6; transition: background .16s ease; }
    .student-row:hover { background: #F8FAFC; }
    .student-info { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .student-roll { display: inline-grid; place-items: center; flex: 0 0 40px; min-height: 32px; border-radius: 8px; background: #F1F5F9; color: #64748B; font-size: .78rem; font-weight: 700; }
    .student-name { overflow: hidden; color: #1E293B; font-size: .92rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
    .student-status { display: flex; align-items: center; justify-content: flex-end; gap: 7px; }
    .status-btn { min-width: 78px; min-height: 38px; padding: 0 11px; border: 1px solid #D9E2EC; border-radius: 9px; background: #fff; color: #475569; font-size: .78rem; font-weight: 650; cursor: pointer; transition: background .16s ease, border-color .16s ease, color .16s ease; white-space: nowrap; }
    .status-btn:hover { border-color: var(--navy-2); background: #F3F7FC; }
    .status-btn.active.present { border-color: #86EFAC; background: #DCFCE7; color: #15803D; }
    .status-btn.active.absent { border-color: #FCA5A5; background: #FEE2E2; color: #B91C1C; }
    .status-btn.active.half-day { border-color: #FCD34D; background: #FEF3C7; color: #B45309; }
    .status-btn.active.leave { border-color: #D8B4FE; background: #F3E8FF; color: #7E22CE; }
    .status-btn:focus-visible { outline-offset: 2px; }
    .roster-empty { padding: 32px 16px; }
    .attendance-empty { margin-top: 0; border-radius: 14px; box-shadow: var(--attendance-shadow); }
    .attendance-month-filter { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; box-shadow: var(--attendance-shadow); }
    .attendance-month-filter .input { width: auto; }
    .top { margin-top: 16px; } .pad { padding: 11px 16px; }
    @media (max-width: 900px) {
      .attendance-toolbar { align-items: flex-start; flex-direction: column; }
      .attendance-actions { width: 100%; }
      .attendance-actions .btn { flex: 1; }
      .student-row { grid-template-columns: 1fr; gap: 10px; }
      .student-status { justify-content: flex-start; }
    }
    @media (max-width: 700px) {
      .attendance-filters { grid-template-columns: 1fr; gap: 12px; padding: 14px; }
      .attendance-toolbar { top: calc(var(--header-h) + 8px); padding: 12px; }
      .attendance-summary { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 14px; }
      .roster-heading { align-items: stretch; flex-direction: column; padding: 14px 12px 10px; }
      .roster-search { width: 100%; }
      .student-row { padding: 13px 12px; }
      .student-status { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
      .status-btn { width: 100%; min-width: 0; }
    }
  `],
})
export class AttendanceComponent {
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);

  readonly choices = CHOICES; readonly today = todayIso();
  readonly staff = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly classOptions = signal<Option[]>([]); private allSections = signal<Option[]>([]);
  readonly classId = signal<number | null>(null); readonly sectionId = signal<number | null>(null);
  readonly sectionOptions = computed(() => this.allSections().filter(s => s.parentId === this.classId()));
  readonly date = signal(this.today);
  readonly rows = signal<Row[]>([]); readonly loading = signal(false); readonly saving = signal(false);
  readonly total = signal(0); readonly totalPages = signal(0);
  readonly rosterSummary = signal<RosterSummary>({ total: 0, present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, unmarked: 0 });
  readonly searchTerm = signal('');
  readonly page = signal(0); readonly size = signal(10);
  readonly pageCount = computed(() => this.totalPages());
  readonly visibleRows = computed(() => this.rows());
  private edits = signal<Record<number, AttendanceEdit>>({});
  private markAllPresent = signal(false);
  readonly hasChanges = computed(() => this.markAllPresent() || Object.keys(this.edits()).length > 0 || this.rows().some(r => r.status === null));
  readonly month = signal(this.today.slice(0, 7));
  readonly mine = signal<any | null>(null);
  readonly counts = computed(() => {
    const c: Record<Choice, number> = { PRESENT: 0, ABSENT: 0, HALF_DAY: 0, LEAVE: 0 };
    const summary = this.rosterSummary();
    if (this.markAllPresent()) {
      c.PRESENT = summary.total;
    } else {
      c.PRESENT = summary.present;
      c.ABSENT = summary.absent;
      c.HALF_DAY = summary.halfDay;
      c.LEAVE = summary.leave;
    }
    for (const edit of Object.values(this.edits())) {
      if (edit.previousStatus && edit.previousStatus !== 'LATE') c[edit.previousStatus]--;
      c[edit.status]++;
    }
    return c;
  });

  constructor() {
    if (this.staff()) this.loadScope();
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      this.month();
      if (role === 'STUDENT' || role === 'PARENT') untracked(() => this.loadMine(role === 'PARENT' ? child : null));
    });
  }

  /** Teacher scopes include taught sections and class-teacher sections; admins see everything. */
  private loadScope() {
    if (this.auth.has('ADMIN')) {
      this.lookups.get('classes').subscribe({ next: o => this.classOptions.set(o), error: e => this.toast.error(errorMessage(e)) });
      this.lookups.get('sections').subscribe({ next: o => this.allSections.set(o), error: e => this.toast.error(errorMessage(e)) });
    } else {
      this.api.get<TeacherScope>('/teachers/me/scope').subscribe({
        next: scope => {
          const cl = new Map<number, Option>(), se = new Map<number, Option>();
          for (const e of scope.classSections) {
            cl.set(e.classId, { id: e.classId, label: e.className });
            se.set(e.sectionId, { id: e.sectionId, label: e.sectionName, parentId: e.classId });
          }
          this.classOptions.set([...cl.values()]);
          this.allSections.set([...se.values()]);
        },
        error: e => this.toast.error(errorMessage(e)),
      });
    }
  }

  eff(r: Row): Status { return this.edits()[r.studentId]?.status ?? (this.markAllPresent() ? 'PRESENT' : r.status ?? 'PRESENT'); }
  isLegacyLate(r: Row): boolean { return r.status === 'LATE' && this.edits()[r.studentId] === undefined && !this.markAllPresent(); }
  isUnmarked(r: Row): boolean { return r.status === null && this.edits()[r.studentId] === undefined && !this.markAllPresent(); }
  set(r: Row, status: Choice) {
    const current = this.edits()[r.studentId];
    const previousStatus = current?.previousStatus ?? (this.markAllPresent() ? 'PRESENT' : r.status);
    this.edits.update(m => ({ ...m, [r.studentId]: { status, remarks: r.remarks, previousStatus } }));
  }
  markAll() { this.markAllPresent.set(true); this.edits.set({}); }
  setClass(v: string) {
    this.classId.set(v ? +v : null); this.sectionId.set(null); this.rows.set([]);
    this.total.set(0); this.totalPages.set(0); this.rosterSummary.set({ total: 0, present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, unmarked: 0 });
    this.edits.set({}); this.markAllPresent.set(false); this.loading.set(false); this.page.set(0);
  }
  setSection(v: string) { this.sectionId.set(v ? +v : null); this.page.set(0); this.loadRoster(true); }
  setDate(v: string) { if (v) { this.date.set(v); this.page.set(0); this.loadRoster(true); } }
  setSearch(v: string) { this.searchTerm.set(v); this.page.set(0); this.loadRoster(); }
  setPage(page: number) { this.page.set(page); this.loadRoster(); }
  setSize(size: number) { this.size.set(size); this.page.set(0); this.loadRoster(); }
  setMonth(v: string) { if (v) this.month.set(v); }

  private loadRoster(resetEdits = false) {
    const c = this.classId(), s = this.sectionId();
    if (resetEdits) { this.edits.set({}); this.markAllPresent.set(false); }
    if (!c || !s) {
      this.rows.set([]); this.total.set(0); this.totalPages.set(0); this.loading.set(false); return;
    }
    this.loading.set(true);
    this.api.get<RosterPage>(`/attendance/class/${c}/section/${s}/page`, {
      date: this.date(), search: this.searchTerm(), page: this.page(), size: this.size(),
    }).subscribe({
      next: r => {
        if (r.totalPages > 0 && this.page() >= r.totalPages) {
          this.page.set(r.totalPages - 1);
          this.loadRoster();
          return;
        }
        this.rows.set(r.content); this.total.set(r.totalElements); this.totalPages.set(r.totalPages);
        this.rosterSummary.set(r.summary); this.loading.set(false);
      },
      error: e => { this.rows.set([]); this.total.set(0); this.totalPages.set(0); this.loading.set(false); this.toast.error(errorMessage(e)); } });
  }

  save() {
    if (!this.classId() || !this.sectionId() || !this.hasChanges()) return;
    this.saving.set(true);
    const entries = Object.entries(this.edits()).map(([studentId, edit]) => ({
      studentId: Number(studentId), status: edit.status, remarks: edit.remarks,
    }));
    const changedIds = new Set(entries.map(entry => entry.studentId));
    for (const row of this.rows()) {
      if (!changedIds.has(row.studentId) && row.status === null) {
        entries.push({ studentId: row.studentId, status: 'PRESENT', remarks: row.remarks });
      }
    }
    this.api.post('/attendance', {
      classId: this.classId(), sectionId: this.sectionId(), date: this.date(), entries, markAllPresent: this.markAllPresent(),
    }).subscribe({
      next: r => {
        this.saving.set(false); this.toast.ok(r.message);
        this.edits.set({}); this.markAllPresent.set(false); this.loadRoster();
      },
      error: e => { this.saving.set(false); this.toast.error(errorMessage(e)); } });
  }

  private loadMine(studentId: number | null) {
    const [y, m] = this.month().split('-').map(Number);
    const from = `${this.month()}-01`;
    const last = new Date(y, m, 0).getDate();
    const to = `${this.month()}-${String(last).padStart(2, '0')}`;
    this.api.get<any>('/attendance', { studentId, fromDate: from, toDate: to }).subscribe(r => this.mine.set(r));
  }
}
