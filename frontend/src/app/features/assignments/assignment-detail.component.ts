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
  templateUrl: './assignment-detail.component.html',
  styleUrl: './assignment-detail.component.css'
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
