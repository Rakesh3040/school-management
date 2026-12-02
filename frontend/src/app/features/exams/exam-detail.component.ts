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
  templateUrl: './exam-detail.component.html',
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
