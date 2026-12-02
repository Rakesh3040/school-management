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
  templateUrl: './timetable.component.html',
  styleUrl: './timetable.component.css'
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
