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
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>{{ subject() }} marks</h1><p class="muted">{{ exam() }} · maximum {{ max() }}. Save as draft while you work; publish when final.</p></div>
        <a class="btn" routerLink="/exams">Back to exams</a>
      </header>
      <section class="card toolbar">
        <select class="input" aria-label="Section" (change)="pick($any($event.target).value)">
          <option value="">Choose a section</option>@for (s of sections(); track s.id) { <option [value]="s.id">Section {{ s.label }}</option> }
        </select>
      </section>

      @if (rows().length) {
        <section class="card flush">
          <div class="bar"><span><strong>{{ filled() }}</strong> of {{ rows().length }} entered</span><span class="spacer"></span>
            <button class="btn" [disabled]="busy()" (click)="save(false)">Save draft</button>
            <button class="btn primary" [disabled]="busy()" (click)="save(true)">Publish marks</button></div>
          @for (r of rows(); track r.studentId) {
            <div class="stu">
              <span class="roll">{{ r.rollNumber ?? '' }}</span><span class="nm">{{ r.name }}</span>
              @if (r.status === 'PUBLISHED') { <app-badge value="PUBLISHED" /> }
              <input class="input m" type="number" min="0" [max]="max()" step="0.5" [(ngModel)]="r.v" [attr.aria-label]="'Marks for ' + r.name" placeholder="—" [class.invalid]="over(r)" />
              <input class="input rm" [(ngModel)]="r.r" [attr.aria-label]="'Remarks for ' + r.name" placeholder="Remarks" />
              <span class="gr">{{ r.grade }}</span>
            </div>
          }
        </section>
      } @else if (sectionId()) { <p class="empty card">No active students in this section.</p> }
    </div>`,
  styles: [`
    .toolbar { margin-bottom: 14px; padding: 12px; max-width: 320px; }
    .bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 12px 14px; background: var(--navy-soft); position: sticky; top: var(--header-h); z-index: 5; }
    .stu { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-top: 1px solid var(--border); }
    .roll { width: 28px; text-align: right; color: var(--text-2); } .nm { flex: 1; min-width: 0; } .m { width: 96px; } .rm { width: 200px; } .gr { width: 36px; font-weight: 600; color: var(--navy); }
    @media (max-width: 700px) { .stu { flex-wrap: wrap; } .rm { flex: 1 1 100%; width: auto; } }
  `],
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
