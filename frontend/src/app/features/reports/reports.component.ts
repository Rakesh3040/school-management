import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { todayIso } from '../../shared/format';
import { PagerComponent } from '../../shared/pager.component';

type Kind = 'student-summary' | 'attendance-summary' | 'fee-summary' | 'exam-result-summary';
const TITLES: Record<Kind, string> = { 'student-summary': 'Students per class', 'attendance-summary': 'Attendance by class', 'fee-summary': 'Fee collection by class', 'exam-result-summary': 'Exam results by class' };

@Component({
  selector: 'app-reports',
  imports: [FormsModule, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
})
export class ReportsComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly kinds = Object.keys(TITLES) as Kind[]; readonly titles = TITLES;
  readonly kind = signal<Kind>('student-summary');
  from = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10); to = todayIso(); examId: number | null = null;
  readonly page = signal(0); readonly size = signal(10); readonly total = signal(0); readonly totalPages = signal(0);
  readonly exams = signal<any[]>([]); readonly rows = signal<Record<string, any>[]>([]); readonly ran = signal(false);
  readonly cols = computed(() => (this.rows()[0] ? Object.keys(this.rows()[0]) : []));
  readonly pageCount = computed(() => this.totalPages());
  readonly visibleRows = computed(() => this.rows());

  constructor() { this.api.page<any>('/exams', { size: 100, sort: 'startDate,desc' }).subscribe((p: Page<any>) => this.exams.set(p.content)); }

  pick(k: Kind) { this.kind.set(k); this.rows.set([]); this.total.set(0); this.totalPages.set(0); this.page.set(0); this.ran.set(false); }
  nice(c: string) { return c.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase()); }

  private params(): Record<string, any> | null {
    if (this.kind() === 'attendance-summary') return { fromDate: this.from, toDate: this.to };
    if (this.kind() === 'exam-result-summary') { if (!this.examId) { this.toast.error('Choose an exam first.'); return null; } return { examId: this.examId }; }
    return {};
  }

  run() {
    const p = this.params(); if (!p) return;
    this.page.set(0);
    this.loadPage(p);
  }

  setPage(page: number) { this.page.set(page); const p = this.params(); if (p) this.loadPage(p); }
  setSize(size: number) { this.size.set(size); this.page.set(0); const p = this.params(); if (p) this.loadPage(p); }

  private loadPage(filters: Record<string, any>) {
    this.api.page<Record<string, any>>(`/reports/${this.kind()}`, {
      ...filters, page: this.page(), size: this.size(),
    }).subscribe({
      next: result => {
        this.rows.set(result.content); this.total.set(result.totalElements);
        this.totalPages.set(result.totalPages); this.ran.set(true);
      },
      error: e => this.toast.error(errorMessage(e)),
    });
  }

  csv() {
    const p = this.params(); if (!p) return;
    this.api.blob(`/reports/${this.kind()}?format=csv&` + new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)])).toString()).subscribe(b => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${this.kind()}.csv`; a.click(); URL.revokeObjectURL(a.href);
    });
  }
}
