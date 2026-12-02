import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { ProfilePhotoComponent } from '../../shared/profile-photo.component';
import { ConfirmService } from '../../shared/feedback';
import { inr, todayIso } from '../../shared/format';

@Component({
  selector: 'app-student-detail',
  imports: [DatePipe, RouterLink, BadgeComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './student-detail.component.html',
  styleUrl: './student-detail.component.css'
})
export class StudentDetailComponent implements OnInit {
  id = input.required<string>();
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  readonly auth = inject(AuthService);
  readonly inr = inr;

  readonly s = signal<any | null>(null);
  readonly marks = signal<any[]>([]);
  readonly history = signal<any[]>([]);
  readonly historyError = signal<string | null>(null);
  readonly att = signal<any | null>(null);
  readonly fee = signal<any | null>(null);
  readonly found = signal<any[]>([]);
  readonly accountMade = signal(false);
  private timer: any;

  ngOnInit() {
    const id = Number(this.id());
    this.reload(id);
    this.api.get<any[]>('/marks', { studentId: id }).subscribe(m => this.marks.set(m.slice(0, 10)));
    const to = todayIso(), from = to.slice(0, 8) + '01';
    this.api.get<any>('/attendance', { studentId: id, fromDate: from, toDate: to }).subscribe(r => this.att.set(r.summary));
    if (this.auth.has('ADMIN')) this.api.get<any>('/fees/summary', { studentId: id }).subscribe(f => this.fee.set(f));
    if (this.auth.has('ADMIN')) {
      this.api.page<any>('/audit-logs', { entityType: 'Student', entityId: id, page: 0, size: 10, sort: 'createdAt,desc' }).subscribe({
        next: result => this.history.set(result.content),
        error: err => this.historyError.set(errorMessage(err)),
      });
    }
  }

  private reload(id = Number(this.id())) { this.api.get<any>(`/students/${id}`).subscribe(s => this.s.set(s)); }

  searchParents(term: string) {
    clearTimeout(this.timer);
    if (term.trim().length < 2) { this.found.set([]); return; }
    this.timer = setTimeout(() => this.api.page<any>('/parents', { search: term.trim(), size: 5 }).subscribe((p: Page<any>) => this.found.set(p.content)), 350);
  }
  link(parentId: number) {
    this.api.post(`/students/${this.id()}/parents`, { parentId }).subscribe({
      next: r => { this.toast.ok(r.message); this.found.set([]); this.reload(); }, error: e => this.toast.error(errorMessage(e)) });
  }
  async unlink(parentId: number) {
    if (!(await this.confirm.ask('Remove this parent from the student?', 'Remove'))) return;
    this.api.delete(`/students/${this.id()}/parents/${parentId}`).subscribe({ next: r => { this.toast.ok(r.message); this.reload(); }, error: e => this.toast.error(errorMessage(e)) });
  }
  createAccount() {
    this.api.post(`/students/${this.id()}/account`).subscribe({
      next: r => { this.toast.ok(r.message + ' The username is the admission number.'); this.accountMade.set(true); },
      error: e => { this.toast.error(errorMessage(e, 'Could not create the login')); } });
  }
}
