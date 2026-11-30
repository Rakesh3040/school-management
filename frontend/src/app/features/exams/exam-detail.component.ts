import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { LookupService } from '../../core/lookup.service';
import { Option, ScheduleResponse } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../shared/feedback';
import { hm } from '../../shared/format';
import { ModalComponent } from '../../shared/modal.component';

@Component({
  selector: 'app-exam-detail',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>{{ title() }}</h1><p class="muted">Exam schedule{{ staff() ? '. Open a subject to enter marks.' : '.' }}</p></div>
        <div class="row"><a class="btn" routerLink="/exams">All exams</a>
          @if (staff()) { <button class="btn primary" (click)="openAdd()">Add subject</button> }</div>
      </header>
      <section class="card flush">
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Date</th><th>Time</th><th>Class</th><th>Subject</th><th>Max</th><th>Pass</th>@if (staff()) { <th class="right">Actions</th> }</tr></thead>
          <tbody>
            @for (s of rows(); track s.id) {
              <tr><td>{{ s.examDate | date: 'EEE, d MMM y' }}</td><td>{{ hm(s.startTime) }}{{ s.endTime ? ' – ' + hm(s.endTime) : '' }}</td><td>{{ s.className }}</td><td>{{ s.subjectName }}</td><td>{{ s.maxMarks }}</td><td>{{ s.passMarks }}</td>
                @if (staff()) { <td class="actions"><a class="btn sm" [routerLink]="['/exam-schedules', s.id, 'marks']" [queryParams]="{ classId: s.classId, subject: s.subjectName, exam: s.examName, max: s.maxMarks }">Marks</a>
                  @if (auth.has('ADMIN')) { <button class="btn sm danger" (click)="remove(s)">Remove</button> }</td> }
              </tr>
            } @empty { <tr><td [attr.colspan]="staff() ? 7 : 6" class="empty">Nothing scheduled yet.</td></tr> }
          </tbody></table></div>
      </section>
    </div>

    @if (adding()) {
      <app-modal title="Add subject to exam" (closed)="adding.set(false)">
        <form [formGroup]="form" (ngSubmit)="save()" id="es-form" novalidate><div class="form-grid">
          <div class="field"><label for="e1">Class *</label><select id="e1" class="input" formControlName="classId"><option [ngValue]="null">Select…</option>@for (c of classes(); track c.id) { <option [ngValue]="c.id">{{ c.label }}</option> }</select></div>
          <div class="field"><label for="e2">Subject *</label><select id="e2" class="input" formControlName="subjectId"><option [ngValue]="null">Select…</option>@for (s of subjects(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }</select></div>
          <div class="field"><label for="e3">Date *</label><input id="e3" type="date" class="input" formControlName="examDate" /></div>
          <div class="field"></div>
          <div class="field"><label for="e4">Starts</label><input id="e4" type="time" class="input" formControlName="startTime" /></div>
          <div class="field"><label for="e5">Ends</label><input id="e5" type="time" class="input" formControlName="endTime" /></div>
          <div class="field"><label for="e6">Maximum marks *</label><input id="e6" type="number" min="1" class="input" formControlName="maxMarks" /></div>
          <div class="field"><label for="e7">Pass marks *</label><input id="e7" type="number" min="0" class="input" formControlName="passMarks" /></div>
        </div></form>
        <ng-container footer><button class="btn" type="button" (click)="adding.set(false)">Cancel</button><button class="btn primary" type="submit" form="es-form" [disabled]="form.invalid">Add</button></ng-container>
      </app-modal>
    }`,
})
export class ExamDetailComponent {
  id = input.required<string>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private lookups = inject(LookupService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);
  readonly hm = hm;

  readonly rows = signal<ScheduleResponse[]>([]);
  readonly adding = signal(false);
  readonly classes = signal<Option[]>([]); readonly subjects = signal<Option[]>([]);
  readonly staff = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly title = computed(() => this.rows()[0]?.examName ?? 'Exam');
  form = new FormGroup({
    classId: new FormControl<number | null>(null, Validators.required), subjectId: new FormControl<number | null>(null, Validators.required),
    examDate: new FormControl('', Validators.required), startTime: new FormControl(''), endTime: new FormControl(''),
    maxMarks: new FormControl(100, [Validators.required, Validators.min(1)]), passMarks: new FormControl(35, [Validators.required, Validators.min(0)]),
  });

  constructor() {
    if (this.staff()) { this.lookups.get('classes').subscribe(o => this.classes.set(o)); this.lookups.get('subjects').subscribe(o => this.subjects.set(o)); }
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      untracked(() => this.load());
    });
  }

  load() { this.api.get<ScheduleResponse[]>(`/exams/${this.id()}/schedules`, { studentId: this.kids.studentParam() }).subscribe(r => this.rows.set(r)); }
  openAdd() { this.form.reset({ maxMarks: 100, passMarks: 35 }); this.adding.set(true); }
  save() {
    this.api.post(`/exams/${this.id()}/schedules`, this.form.getRawValue()).subscribe({
      next: r => { this.toast.ok(r.message); this.adding.set(false); this.load(); }, error: e => this.toast.error(errorMessage(e)) });
  }
  async remove(s: ScheduleResponse) {
    if (!(await this.confirm.ask(`Remove ${s.subjectName} for class ${s.className}?`, 'Remove'))) return;
    this.api.delete(`/exam-schedules/${s.id}`).subscribe({ next: r => { this.toast.ok(r.message); this.load(); }, error: e => this.toast.error(errorMessage(e, 'Marks exist for this subject, so it cannot be removed.')) });
  }
}
