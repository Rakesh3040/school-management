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
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>Bulk import students</h1><p class="muted">Upload one CSV file. Every row is checked first; nothing is saved until you confirm.</p></div>
        <a class="btn" routerLink="/students">Back to students</a>
      </header>

      <section class="card stack">
        <ol class="steps">
          <li>Download the template and fill in one student per row. Class and section are matched by name for the current academic year.</li>
          <li>Save as CSV (in Excel: Save As, CSV UTF-8) and choose the file below.</li>
          <li>Check the report, fix any listed rows, then import the valid rows.</li>
        </ol>
        <div class="row">
          <button class="btn" type="button" (click)="template()"><app-icon name="upload" [size]="18" /> Download template</button>
          <label class="btn primary file">
            <app-icon name="upload" [size]="18" /> {{ file() ? 'Choose another file' : 'Choose CSV file' }}
            <input type="file" accept=".csv,text/csv" (change)="pick($event)" hidden />
          </label>
          @if (file(); as f) { <span class="muted">{{ f.name }} ({{ f.size / 1024 | number: '1.0-0' }} KB)</span> }
        </div>
        @if (file() && !result()) { <div><button class="btn primary" [disabled]="busy()" (click)="run(true)">{{ busy() ? 'Checking…' : 'Check file' }}</button></div> }
      </section>

      @if (result(); as r) {
        <section class="card stack top">
          <div class="grid c4">
            <div class="stat"><span class="label">Rows in file</span><span class="value">{{ r.total | number }}</span></div>
            <div class="stat"><span class="label">Ready to import</span><span class="value ok">{{ r.valid | number }}</span></div>
            <div class="stat"><span class="label">Rows with problems</span><span class="value bad">{{ r.invalid | number }}</span></div>
            <div class="stat"><span class="label">{{ r.dryRun ? 'Imported' : 'Created' }}</span><span class="value">{{ r.created | number }}</span></div>
          </div>
          @if (r.dryRun && r.valid > 0) {
            <div class="row">
              <button class="btn primary" [disabled]="busy()" (click)="run(false)">{{ busy() ? 'Importing…' : 'Import ' + (r.valid | number) + ' valid rows' }}</button>
              @if (r.invalid > 0) { <span class="muted small">Rows with problems are skipped. Fix them in the file and import again.</span> }
            </div>
          }
          @if (!r.dryRun) { <p role="status"><strong>Import finished.</strong> {{ r.created | number }} students created, {{ r.failed | number }} skipped. <a routerLink="/students">View students</a></p> }
          @if (r.errors.length) {
            <div class="table-wrap">
              <table class="table"><thead><tr><th>Row</th><th>Problem</th></tr></thead>
                <tbody>@for (e of r.errors; track e.row) { <tr><td>{{ e.row }}</td><td>{{ e.message }}</td></tr> }</tbody></table>
            </div>
            @if (r.invalid > r.errors.length) { <p class="muted small">Showing the first {{ r.errors.length }} of {{ r.invalid | number }} problem rows.</p> }
          }
        </section>
      }
    </div>`,
  styles: [`
    .steps { margin: 0; padding-left: 20px; display: grid; gap: 6px; } .top { margin-top: 16px; }
    .file { cursor: pointer; } .ok { color: var(--ok) !important; } .bad { color: var(--danger) !important; }
  `],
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
