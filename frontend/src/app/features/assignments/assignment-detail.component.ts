import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { downloadFile } from './download';

interface Row { studentId: number; name: string; rollNumber: number | null; status: string; submittedAt: string | null; marks: number | null; feedback: string | null; remarks: string | null; attachmentUrl: string | null; m?: string; f?: string; }

@Component({
  selector: 'app-assignment-detail',
  imports: [DatePipe, FormsModule, RouterLink, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (info(); as a) {
        <header class="page-head"><div><h1>{{ a.title }}</h1><p class="muted">Due {{ a.dueDate | date: 'd MMM y' }} · out of {{ a.maxMarks }} marks</p></div>
          <a class="btn" routerLink="/assignments">Back</a></header>
        <section class="card flush">
          @for (r of rows(); track r.studentId) {
            <article class="row-item">
              <div class="who"><strong>{{ r.name }}</strong><span class="muted small">Roll {{ r.rollNumber ?? '—' }}
                @if (r.submittedAt) { · sent {{ r.submittedAt | date: 'd MMM, h:mm a' }} }</span>
                @if (r.remarks) { <span class="small">“{{ r.remarks }}”</span> }
                @if (r.attachmentUrl) { <button class="linkbtn" (click)="open(r.attachmentUrl)">Download work</button> }</div>
              <app-badge [value]="r.status" />
              @if (r.status !== 'ASSIGNED') {
                <div class="grade">
                  <input class="input marks" type="number" min="0" [max]="a.maxMarks" [(ngModel)]="r.m" [attr.aria-label]="'Marks for ' + r.name" placeholder="Marks" />
                  <input class="input fb" [(ngModel)]="r.f" [attr.aria-label]="'Feedback for ' + r.name" placeholder="Feedback" />
                  <button class="btn sm primary" (click)="grade(r, false)">Save</button>
                  <button class="btn sm" (click)="grade(r, true)">Return</button>
                </div>
              } @else { <span class="muted small">Not submitted</span> }
            </article>
          } @empty { <p class="empty">No students in this section.</p> }
        </section>
      } @else { <p class="empty">Loading…</p> }
    </div>`,
  styles: [`
    .row-item { display: grid; grid-template-columns: minmax(180px, 1.2fr) 110px 2fr; gap: 12px; align-items: center; padding: 12px 16px; border-top: 1px solid var(--border); }
    .row-item:first-of-type { border-top: 0; } .who { display: grid; gap: 2px; }
    .grade { display: flex; gap: 8px; flex-wrap: wrap; } .marks { width: 90px; } .fb { flex: 1 1 160px; width: auto; }
    .linkbtn { background: none; border: 0; padding: 0; color: var(--navy-2); text-decoration: underline; cursor: pointer; justify-self: start; }
    @media (max-width: 800px) { .row-item { grid-template-columns: 1fr; } }
  `],
})
export class AssignmentDetailComponent implements OnInit {
  id = input.required<string>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  readonly info = signal<any | null>(null);
  readonly rows = signal<Row[]>([]);

  ngOnInit() {
    this.api.get<any>(`/assignments/${this.id()}`).subscribe(a => this.info.set(a));
    this.reload();
  }

  private reload() {
    this.api.get<Row[]>(`/assignments/${this.id()}/submissions`).subscribe(r => this.rows.set(r.map(x => ({ ...x, m: x.marks === null ? '' : String(x.marks), f: x.feedback ?? '' }))));
  }

  grade(r: Row, returnToStudent: boolean) {
    if (r.m === '' || r.m === undefined) { this.toast.error('Enter marks first.'); return; }
    this.api.post(`/assignments/${this.id()}/grade`, { studentId: r.studentId, marks: Number(r.m), feedback: r.f, returnToStudent }).subscribe({
      next: res => { this.toast.ok(res.message); this.reload(); }, error: e => this.toast.error(errorMessage(e)) });
  }

  open(url: string) { downloadFile(this.api, url); }
}
