import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pager">
      <span class="muted small">{{ summary() }}</span>
      <span class="spacer"></span>
      <label class="small muted">Rows
        <select class="input size" [value]="size()" (change)="sizeChange.emit(+$any($event.target).value)">
          @for (s of sizes; track s) { <option [value]="s" [selected]="s === size()">{{ s }}</option> }
        </select>
      </label>
      <nav class="pages" aria-label="Pagination">
        <button class="btn sm" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">Previous</button>
        @for (p of pages(); track $index) {
          @if (p === -1) { <span class="gap">…</span> }
          @else { <button class="btn sm num" [class.primary]="p === page()" (click)="pageChange.emit(p)">{{ p + 1 }}</button> }
        }
        <button class="btn sm" [disabled]="page() >= totalPages() - 1" (click)="pageChange.emit(page() + 1)">Next</button>
      </nav>
    </div>`,
  styles: [`
    .pager { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border-top: 1px solid var(--border); }
    .pages { display: flex; gap: 4px; align-items: center; flex-wrap: wrap; }
    .num { min-width: 34px; padding: 0 8px; } .gap { padding: 0 4px; color: var(--text-2); }
    .size { min-height: 32px; width: 72px; padding: 2px 8px; margin-left: 6px; }
    @media (max-width: 700px) { .num { display: none; } .num.primary { display: inline-flex; } .spacer { display: none; } }
  `],
})
export class PagerComponent {
  page = input(0);
  size = input(10);
  total = input(0);
  totalPages = input(0);
  pageChange = output<number>();
  sizeChange = output<number>();
  readonly sizes = [10, 25, 50, 100];

  summary = computed(() => {
    const t = this.total();
    if (t === 0) return 'No records';
    const from = this.page() * this.size() + 1;
    return `Showing ${from.toLocaleString()}–${Math.min(from + this.size() - 1, t).toLocaleString()} of ${t.toLocaleString()}`;
  });

  /** 1 ... 4 5 [6] 7 8 ... 120 */
  pages = computed(() => {
    const n = this.totalPages(), cur = this.page();
    if (n <= 7) return Array.from({ length: n }, (_, i) => i);
    const out: number[] = [0];
    const start = Math.max(1, cur - 1), end = Math.min(n - 2, cur + 1);
    if (start > 1) out.push(-1);
    for (let i = start; i <= end; i++) out.push(i);
    if (end < n - 2) out.push(-1);
    out.push(n - 1);
    return out;
  });
}
