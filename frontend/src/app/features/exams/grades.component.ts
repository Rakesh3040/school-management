import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';

interface G { gradeName: string; minPercent: number; maxPercent: number; }

@Component({
  selector: 'app-grades',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './grades.component.html',
  styleUrl: './grades.component.css'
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
