import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';

interface G { gradeName: string; minPercent: number; maxPercent: number; }

@Component({
  selector: 'app-grades',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Grading rules</h1><p class="muted">Marks are converted to a grade using these percentage ranges. Ranges must not overlap.</p></div>
        <div class="row"><button class="btn" (click)="add()">Add grade</button><button class="btn primary" [disabled]="busy()" (click)="save()">Save rules</button></div></header>
      <section class="card">
        @for (g of rows(); track $index) {
          <div class="g">
            <div class="field"><label [attr.for]="'n' + $index">Grade</label><input [id]="'n' + $index" class="input" [(ngModel)]="g.gradeName" maxlength="5" /></div>
            <div class="field"><label [attr.for]="'a' + $index">From %</label><input [id]="'a' + $index" class="input" type="number" min="0" max="100" [(ngModel)]="g.minPercent" /></div>
            <div class="field"><label [attr.for]="'b' + $index">To %</label><input [id]="'b' + $index" class="input" type="number" min="0" max="100" [(ngModel)]="g.maxPercent" /></div>
            <button class="btn sm danger" (click)="remove($index)" [attr.aria-label]="'Remove grade ' + g.gradeName">Remove</button>
          </div>
        } @empty { <p class="empty">No grading rules. Add a grade to begin.</p> }
      </section>
    </div>`,
  styles: [`.g { display: grid; grid-template-columns: 1fr 1fr 1fr auto; gap: 12px; align-items: end; } .g button { margin-bottom: 12px; }
    @media (max-width: 600px) { .g { grid-template-columns: 1fr 1fr; } }`],
})
export class GradesComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly rows = signal<G[]>([]);
  readonly busy = signal(false);

  constructor() { this.api.get<G[]>('/grades').subscribe(r => this.rows.set(r.map(x => ({ ...x })))); }
  add() { this.rows.update(r => [...r, { gradeName: '', minPercent: 0, maxPercent: 0 }]); }
  remove(i: number) { this.rows.update(r => r.filter((_, k) => k !== i)); }
  save() {
    this.busy.set(true);
    this.api.put('/grades', this.rows().map(r => ({ ...r, minPercent: Number(r.minPercent), maxPercent: Number(r.maxPercent) }))).subscribe({
      next: r => { this.busy.set(false); this.toast.ok(r.message); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
}
