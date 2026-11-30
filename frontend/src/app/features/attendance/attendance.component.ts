import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { LookupService } from '../../core/lookup.service';
import { Option, TimetableEntry } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { todayIso } from '../../shared/format';

type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY';
interface Row { studentId: number; name: string; rollNumber: number | null; status: Status | null; remarks: string | null; }
const CHOICES: { v: Status; short: string; label: string }[] = [
  { v: 'PRESENT', short: 'P', label: 'Present' }, { v: 'ABSENT', short: 'A', label: 'Absent' },
  { v: 'LATE', short: 'L', label: 'Late' }, { v: 'HALF_DAY', short: 'H', label: 'Half day' },
];

@Component({
  selector: 'app-attendance',
  imports: [DatePipe, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Attendance</h1>
        <p class="muted">{{ staff() ? 'Mark a class for one day. Unmarked students start as present.' : 'Daily attendance and your monthly summary.' }}</p></div></header>

      @if (staff()) {
        <section class="card toolbar">
          <select class="input filter" aria-label="Class" (change)="setClass($any($event.target).value)">
            <option value="">Class</option>@for (c of classOptions(); track c.id) { <option [value]="c.id">Class {{ c.label }}</option> }</select>
          <select class="input filter" aria-label="Section" (change)="setSection($any($event.target).value)">
            <option value="">Section</option>@for (s of sectionOptions(); track s.id) { <option [value]="s.id">{{ s.label }}</option> }</select>
          <input class="input filter" type="date" [value]="date()" [max]="today" aria-label="Date" (change)="setDate($any($event.target).value)" />
        </section>

        @if (rows().length) {
          <section class="card flush">
            <div class="bar">
              <span><strong>{{ counts().PRESENT }}</strong> present · <strong>{{ counts().ABSENT }}</strong> absent · <strong>{{ counts().LATE }}</strong> late · <strong>{{ counts().HALF_DAY }}</strong> half day</span>
              <span class="spacer"></span>
              <button class="btn sm" (click)="markAll('PRESENT')">All present</button>
              <button class="btn primary" [disabled]="saving()" (click)="save()">{{ saving() ? 'Saving…' : 'Save attendance' }}</button>
            </div>
            @for (r of rows(); track r.studentId) {
              <div class="stu">
                <span class="roll">{{ r.rollNumber ?? '' }}</span>
                <span class="nm">{{ r.name }}</span>
                <span class="seg" role="radiogroup" [attr.aria-label]="'Attendance for ' + r.name">
                  @for (c of choices; track c.v) {
                    <button type="button" role="radio" [attr.aria-checked]="eff(r) === c.v" [class.on]="eff(r) === c.v" [class]="c.v" [title]="c.label" (click)="set(r, c.v)">{{ c.short }}</button>
                  }
                </span>
              </div>
            }
          </section>
        } @else if (loading()) { <p class="empty">Loading class list…</p> }
        @else { <p class="empty card">{{ classId() && sectionId() ? 'No active students in this section.' : 'Choose a class and section.' }}</p> }
      } @else {
        <section class="card toolbar"><label class="small muted" for="mo">Month</label>
          <input id="mo" class="input filter" type="month" [value]="month()" [max]="today.slice(0, 7)" (change)="setMonth($any($event.target).value)" /></section>
        @if (mine(); as m) {
          <div class="grid c4">
            <div class="card stat"><span class="label">Attendance</span><span class="value">{{ m.summary.total ? m.summary.percentage + '%' : '—' }}</span></div>
            <div class="card stat"><span class="label">Present</span><span class="value">{{ m.summary.present }}</span></div>
            <div class="card stat"><span class="label">Absent</span><span class="value">{{ m.summary.absent }}</span></div>
            <div class="card stat"><span class="label">Late / half day</span><span class="value">{{ m.summary.late }} / {{ m.summary.halfDay }}</span></div>
          </div>
          <section class="card flush top">
            @for (r of m.records; track r.date) { <div class="list-item pad"><span>{{ r.date | date: 'EEE, d MMM' }}</span><span>{{ r.remarks }} <app-badge [value]="r.status" /></span></div> }
            @empty { <p class="empty">No attendance recorded for this month.</p> }
          </section>
        }
      }
    </div>`,
  styles: [`
    .toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 14px; padding: 12px; } .filter { flex: 1 1 160px; width: auto; }
    .bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 12px 14px; background: var(--navy-soft); position: sticky; top: var(--header-h); z-index: 5; }
    .stu { display: flex; align-items: center; gap: 12px; padding: 8px 14px; border-top: 1px solid var(--border); min-height: 56px; }
    .roll { width: 28px; color: var(--text-2); text-align: right; } .nm { flex: 1; min-width: 0; }
    .seg { display: inline-flex; gap: 6px; }
    .seg button { width: 44px; height: 44px; border-radius: 10px; border: 1px solid var(--border); background: #fff; font-weight: 600; cursor: pointer; color: var(--text-2); }
    .seg button.on.PRESENT { background: #DDF3E6; border-color: var(--ok); color: #11663D; }
    .seg button.on.ABSENT { background: #FDE3E6; border-color: var(--danger); color: #A71D2A; }
    .seg button.on.LATE, .seg button.on.HALF_DAY { background: var(--warn-bg); border-color: #D69E2E; color: #8A5A0B; }
    .top { margin-top: 16px; } .pad { padding: 11px 16px; }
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
  private edits = signal<Record<number, Status>>({});
  readonly month = signal(this.today.slice(0, 7));
  readonly mine = signal<any | null>(null);
  readonly counts = computed(() => {
    const c: Record<Status, number> = { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0 };
    for (const r of this.rows()) c[this.eff(r)]++;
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

  /** Teachers only see the classes they teach (derived from their timetable); admins see everything. */
  private loadScope() {
    if (this.auth.has('ADMIN')) {
      this.lookups.get('classes').subscribe(o => this.classOptions.set(o));
      this.lookups.get('sections').subscribe(o => this.allSections.set(o));
    } else {
      this.api.get<TimetableEntry[]>('/timetable/teacher').subscribe(t => {
        const cl = new Map<number, Option>(), se = new Map<number, Option>();
        for (const e of t) { cl.set(e.classId, { id: e.classId, label: e.className }); se.set(e.sectionId, { id: e.sectionId, label: e.sectionName, parentId: e.classId }); }
        this.classOptions.set([...cl.values()]); this.allSections.set([...se.values()]);
      });
    }
  }

  eff(r: Row): Status { return this.edits()[r.studentId] ?? r.status ?? 'PRESENT'; }
  set(r: Row, s: Status) { this.edits.update(m => ({ ...m, [r.studentId]: s })); }
  markAll(s: Status) { this.edits.set(Object.fromEntries(this.rows().map(r => [r.studentId, s]))); }
  setClass(v: string) { this.classId.set(v ? +v : null); this.sectionId.set(null); this.rows.set([]); }
  setSection(v: string) { this.sectionId.set(v ? +v : null); this.loadRoster(); }
  setDate(v: string) { if (v) { this.date.set(v); this.loadRoster(); } }
  setMonth(v: string) { if (v) this.month.set(v); }

  private loadRoster() {
    const c = this.classId(), s = this.sectionId();
    if (!c || !s) { this.rows.set([]); return; }
    this.loading.set(true); this.edits.set({});
    this.api.get<Row[]>(`/attendance/class/${c}/section/${s}`, { date: this.date() }).subscribe({
      next: r => { this.rows.set(r); this.loading.set(false); }, error: () => { this.rows.set([]); this.loading.set(false); } });
  }

  save() {
    this.saving.set(true);
    const entries = this.rows().map(r => ({ studentId: r.studentId, status: this.eff(r), remarks: r.remarks }));
    this.api.post('/attendance', { classId: this.classId(), sectionId: this.sectionId(), date: this.date(), entries }).subscribe({
      next: r => { this.saving.set(false); this.toast.ok(r.message); this.loadRoster(); },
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
