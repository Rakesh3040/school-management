import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { LookupService } from '../../core/lookup.service';
import { Option } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';

interface Row { studentId: number; name: string; rollNumber: number | null; marksObtained: number | null; grade: string | null; remarks: string | null; status: string; v: string; r: string; }

@Component({
  selector: 'app-marks-entry',
  imports: [FormsModule, RouterLink, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marks-entry.component.html',
  styleUrl: './marks-entry.component.css'
})
export class MarksEntryComponent {
  id = input.required<string>();
  classId = input<string>();
  subject = input('Subject');
  exam = input('');
  maxInput = input<string>('100', { alias: 'max' });
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);

  readonly max = computed(() => Number(this.maxInput()) || 100);
  private all = signal<Option[]>([]);
  readonly sections = computed(() => this.all().filter(s => String(s.parentId) === this.classId()));
  readonly sectionId = signal<number | null>(null);
  readonly rows = signal<Row[]>([]);
  readonly busy = signal(false);
  readonly filled = computed(() => this.rows().filter(r => r.v !== '' && r.v !== null).length);

  constructor() { this.lookups.get('sections').subscribe(o => this.all.set(o)); }

  over(r: Row) { return r.v !== '' && (Number(r.v) > this.max() || Number(r.v) < 0); }

  pick(v: string) {
    this.sectionId.set(v ? +v : null);
    if (!v) { this.rows.set([]); return; }
    this.load();
  }

  private load() {
    this.api.get<any[]>(`/exam-schedules/${this.id()}/marks`, { sectionId: this.sectionId() }).subscribe({
      next: r => this.rows.set(r.map(x => ({ ...x, v: x.marksObtained === null ? '' : String(x.marksObtained), r: x.remarks ?? '' }))),
      error: e => { this.rows.set([]); this.toast.error(errorMessage(e)); } });
  }

  save(publish: boolean) {
    if (this.rows().some(r => this.over(r))) { this.toast.error(`Marks must be between 0 and ${this.max()}.`); return; }
    const entries = this.rows().filter(r => r.v !== '' && r.v !== null).map(r => ({ studentId: r.studentId, marksObtained: Number(r.v), remarks: r.r || null }));
    if (!entries.length) { this.toast.error('Enter at least one mark.'); return; }
    this.busy.set(true);
    this.api.post(`/exam-schedules/${this.id()}/marks`, { sectionId: this.sectionId(), publish, entries }).subscribe({
      next: r => { this.busy.set(false); this.toast.ok(r.message); this.load(); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
}
