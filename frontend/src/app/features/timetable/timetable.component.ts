import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { LookupService } from '../../core/lookup.service';
import { Option, TimetableEntry } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../shared/feedback';
import { DAYS, dayLabel, hm } from '../../shared/format';
import { ModalComponent } from '../../shared/modal.component';

@Component({
  selector: 'app-timetable',
  imports: [ReactiveFormsModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>Timetable</h1><p class="muted">{{ subtitle() }}</p></div>
        @if (isAdmin()) { <button class="btn primary" (click)="openAdd()">Add period</button> }
      </header>

      @if (isAdmin()) {
        <section class="card toolbar">
          <select class="input filter" aria-label="Class" (change)="setClass($any($event.target).value)">
            <option value="">Choose a class</option>
            @for (c of classes(); track c.id) { <option [value]="c.id">Class {{ c.label }}</option> }
          </select>
          <select class="input filter" aria-label="Section" (change)="setSection($any($event.target).value)">
            <option value="">Section</option>
            @for (s of sectionsOfClass(); track s.id) { <option [value]="s.id">{{ s.label }}</option> }
          </select>
          <select class="input filter" aria-label="Teacher" (change)="setTeacher($any($event.target).value)">
            <option value="">…or view a teacher</option>
            @for (t of teachers(); track t.id) { <option [value]="t.id">{{ t.label }}</option> }
          </select>
        </section>
      }

      @if (loading()) { <p class="empty">Loading…</p> }
      @else if (entries().length === 0) { <p class="empty card">{{ isAdmin() ? 'Choose a class and section, or a teacher, to see the timetable.' : 'No periods scheduled yet.' }}</p> }
      @else {
        <div class="week">
          @for (d of days; track d) {
            <section class="card day" [class.today]="d === todayName">
              <h3>{{ label(d) }}</h3>
              @for (e of byDay()[d] ?? []; track e.id) {
                <div class="slot">
                  <span class="time">{{ hm(e.startTime) }}<small>{{ hm(e.endTime) }}</small></span>
                  <span class="what"><strong>{{ e.subjectName }}</strong>
                    <small class="muted">{{ showTeacher() ? e.teacherName : 'Class ' + e.className + '-' + e.sectionName }}{{ e.roomNumber ? ' · Room ' + e.roomNumber : '' }}</small></span>
                  @if (isAdmin()) { <button class="btn sm danger" (click)="remove(e)" [attr.aria-label]="'Remove ' + e.subjectName">✕</button> }
                </div>
              } @empty { <p class="muted small">No periods</p> }
            </section>
          }
        </div>
      }
    </div>

    @if (adding()) {
      <app-modal title="Add period" (closed)="adding.set(false)">
        <form [formGroup]="form" (ngSubmit)="save()" id="tt-form" novalidate>
          <div class="form-grid">
            <div class="field"><label for="tc">Class</label><select id="tc" class="input" formControlName="classId">
              <option [ngValue]="null">Select…</option>@for (c of classes(); track c.id) { <option [ngValue]="c.id">{{ c.label }}</option> }</select></div>
            <div class="field"><label for="ts">Section</label><select id="ts" class="input" formControlName="sectionId">
              <option [ngValue]="null">Select…</option>@for (s of formSections(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }</select></div>
            <div class="field"><label for="tj">Subject</label><select id="tj" class="input" formControlName="subjectId">
              <option [ngValue]="null">Select…</option>@for (s of subjects(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }</select></div>
            <div class="field"><label for="tt">Teacher</label><select id="tt" class="input" formControlName="teacherId">
              <option [ngValue]="null">Select…</option>@for (t of teachers(); track t.id) { <option [ngValue]="t.id">{{ t.label }}</option> }</select></div>
            <div class="field"><label for="td">Day</label><select id="td" class="input" formControlName="dayOfWeek">@for (d of days; track d) { <option [value]="d">{{ label(d) }}</option> }</select></div>
            <div class="field"><label for="tr">Room</label><input id="tr" class="input" formControlName="roomNumber" /></div>
            <div class="field"><label for="t1">Starts</label><input id="t1" type="time" class="input" formControlName="startTime" /></div>
            <div class="field"><label for="t2">Ends</label><input id="t2" type="time" class="input" formControlName="endTime" /></div>
          </div>
          <p class="muted small">A teacher or a class cannot have two overlapping periods.</p>
        </form>
        <ng-container footer>
          <button class="btn" type="button" (click)="adding.set(false)">Cancel</button>
          <button class="btn primary" type="submit" form="tt-form" [disabled]="form.invalid">Add period</button>
        </ng-container>
      </app-modal>
    }`,
  styles: [`
    .toolbar { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; padding: 12px; } .filter { flex: 1 1 180px; width: auto; }
    .week { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
    .day h3 { margin-bottom: 8px; } .day.today { border-color: var(--navy-2); box-shadow: 0 0 0 2px var(--navy-soft); }
    .slot { display: flex; gap: 12px; align-items: center; padding: 9px 0; border-top: 1px solid var(--border); }
    .time { display: grid; font-weight: 600; min-width: 48px; color: var(--navy); } .time small { color: var(--text-2); font-weight: 400; }
    .what { display: grid; flex: 1; }
  `],
})
export class TimetableComponent {
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);

  readonly days = DAYS; readonly label = dayLabel; readonly hm = hm;
  readonly todayName = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'][new Date().getDay()];
  readonly entries = signal<TimetableEntry[]>([]);
  readonly loading = signal(false);
  readonly classes = signal<Option[]>([]); readonly sections = signal<Option[]>([]);
  readonly subjects = signal<Option[]>([]); readonly teachers = signal<Option[]>([]);
  readonly classId = signal<number | null>(null); readonly sectionId = signal<number | null>(null);
  readonly teacherId = signal<number | null>(null);
  readonly adding = signal(false);
  readonly isAdmin = computed(() => this.auth.has('ADMIN'));
  readonly showTeacher = computed(() => this.auth.has('STUDENT', 'PARENT') || (this.isAdmin() && !this.teacherId()));
  readonly byDay = computed(() => {
    const m: Record<string, TimetableEntry[]> = {};
    for (const e of this.entries()) (m[e.dayOfWeek] ??= []).push(e);
    return m;
  });
  readonly sectionsOfClass = computed(() => this.sections().filter(s => s.parentId === this.classId()));
  readonly subtitle = computed(() => this.auth.has('TEACHER') ? 'Your weekly periods.' : this.isAdmin() ? 'Manage class and teacher timetables.' : 'The weekly class schedule.');

  form = new FormGroup({
    classId: new FormControl<number | null>(null, Validators.required), sectionId: new FormControl<number | null>(null, Validators.required),
    subjectId: new FormControl<number | null>(null, Validators.required), teacherId: new FormControl<number | null>(null, Validators.required),
    dayOfWeek: new FormControl('MONDAY', { nonNullable: true }), roomNumber: new FormControl(''),
    startTime: new FormControl('', Validators.required), endTime: new FormControl('', Validators.required),
  });
  readonly formClass = signal<number | null>(null);
  readonly formSections = computed(() => this.sections().filter(s => s.parentId === this.formClass()));

  constructor() {
    if (this.isAdmin()) {
      this.lookups.get('classes').subscribe(o => this.classes.set(o));
      this.lookups.get('sections').subscribe(o => this.sections.set(o));
      this.lookups.get('subjects').subscribe(o => this.subjects.set(o));
      this.lookups.get('teachers').subscribe(o => this.teachers.set(o));
    }
    this.form.controls.classId.valueChanges.subscribe(v => { this.formClass.set(v); this.form.controls.sectionId.setValue(null); });
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      untracked(() => {
        if (role === 'STUDENT' || role === 'PARENT') this.fetch('/timetable/student', { studentId: role === 'PARENT' ? child : null });
        else if (role === 'TEACHER') this.fetch('/timetable/teacher', {});
      });
    });
  }

  setClass(v: string) { this.classId.set(v ? +v : null); this.sectionId.set(null); this.teacherId.set(null); this.entries.set([]); }
  setSection(v: string) { this.sectionId.set(v ? +v : null); this.teacherId.set(null); this.refreshAdmin(); }
  setTeacher(v: string) { this.teacherId.set(v ? +v : null); this.refreshAdmin(); }

  private refreshAdmin() {
    if (this.teacherId()) this.fetch('/timetable/teacher', { teacherId: this.teacherId() });
    else if (this.classId() && this.sectionId()) this.fetch('/timetable/class', { classId: this.classId(), sectionId: this.sectionId() });
    else this.entries.set([]);
  }

  private fetch(path: string, params: Record<string, any>) {
    this.loading.set(true);
    this.api.get<TimetableEntry[]>(path, params).subscribe({ next: r => { this.entries.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  openAdd() { this.form.reset({ dayOfWeek: 'MONDAY', classId: this.classId(), sectionId: this.sectionId() }); this.formClass.set(this.classId()); this.adding.set(true); }

  save() {
    if (this.form.invalid) return;
    this.api.post('/timetable', this.form.getRawValue()).subscribe({
      next: r => { this.toast.ok(r.message); this.adding.set(false); this.refreshAdmin(); },
      error: e => this.toast.error(errorMessage(e)),
    });
  }

  async remove(e: TimetableEntry) {
    if (!(await this.confirm.ask(`Remove ${e.subjectName} on ${dayLabel(e.dayOfWeek)} at ${hm(e.startTime)}?`, 'Remove'))) return;
    this.api.delete(`/timetable/${e.id}`).subscribe({ next: r => { this.toast.ok(r.message); this.refreshAdmin(); }, error: err => this.toast.error(errorMessage(err)) });
  }
}
