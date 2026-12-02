import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../../shared/icon.component';

interface BulkResult { total: number; valid: number; invalid: number; created: number; failed: number; dryRun: boolean; errors: { row: number; message: string }[]; }

@Component({
  selector: 'app-student-import',
  imports: [DecimalPipe, RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './student-import.component.html',
  styleUrl: './student-import.component.css'
})
export class StudentImportComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly file = signal<File | null>(null);
  readonly result = signal<BulkResult | null>(null);
  readonly busy = signal(false);

  pick(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0] ?? null;
    this.file.set(f);
    this.result.set(null);
    if (f) this.run(true);
  }

  run(dryRun: boolean) {
    const f = this.file();
    if (!f) return;
    this.busy.set(true);
    this.api.upload('/students/bulk', f, { dryRun }).subscribe({
      next: (r: BulkResult) => { this.result.set(r); this.busy.set(false); if (!dryRun) this.toast.ok(`${r.created} students imported`); },
      error: err => { this.busy.set(false); this.toast.error(errorMessage(err, 'Could not read the file.')); },
    });
  }

  template() {
    this.api.blob('/students/bulk/template').subscribe(b => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'students-template.csv';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  }
}
