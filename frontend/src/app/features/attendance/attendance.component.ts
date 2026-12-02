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
  templateUrl: './attendance.component.html',
  styleUrl: './attendance.component.css'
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
