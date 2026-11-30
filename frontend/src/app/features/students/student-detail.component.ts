import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { ConfirmService } from '../../shared/feedback';
import { inr, todayIso } from '../../shared/format';

@Component({
  selector: 'app-student-detail',
  imports: [DatePipe, RouterLink, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (s(); as s) {
        <header class="page-head">
          <div><h1>{{ s.firstName }} {{ s.lastName }}</h1>
            <p class="muted">Admission {{ s.admissionNumber }} · Class {{ s.className ?? '—' }}{{ s.sectionName ? ' – ' + s.sectionName : '' }} · <app-badge [value]="s.status" /></p></div>
          <div class="row"><a class="btn" routerLink="/students">Back</a>
            @if (auth.has('ADMIN') && !accountMade()) { <button class="btn" (click)="createAccount()">Create login</button> }</div>
        </header>

        <div class="grid main-side">
          <div class="stack">
            <section class="card"><div class="card-title"><h2>Profile</h2></div>
              <dl class="kv">
                <dt>Date of birth</dt><dd>{{ s.dateOfBirth ? (s.dateOfBirth | date: 'd MMM y') : '—' }}</dd>
                <dt>Gender</dt><dd>{{ s.gender ?? '—' }}</dd>
                <dt>Roll number</dt><dd>{{ s.rollNumber ?? '—' }}</dd>
                <dt>Phone</dt><dd>{{ s.phone ?? '—' }}</dd>
                <dt>Email</dt><dd>{{ s.email ?? '—' }}</dd>
                <dt>Admitted</dt><dd>{{ s.admissionDate ? (s.admissionDate | date: 'd MMM y') : '—' }}</dd>
                <dt>Address</dt><dd>{{ [s.address, s.city, s.state, s.postalCode].filter(x => x).join(', ') || '—' }}</dd>
              </dl></section>

            <section class="card"><div class="card-title"><h2>Recent marks</h2></div>
              <div class="table-wrap"><table class="table"><thead><tr><th>Exam</th><th>Subject</th><th>Marks</th><th>Grade</th><th>Status</th></tr></thead>
                <tbody>@for (m of marks(); track m.id) { <tr><td>{{ m.examName }}</td><td>{{ m.subjectName }}</td><td>{{ m.marksObtained }} / {{ m.maxMarks }}</td><td>{{ m.grade }}</td><td><app-badge [value]="m.status" /></td></tr> }
                  @empty { <tr><td colspan="5" class="empty">No marks yet.</td></tr> }</tbody></table></div></section>
          </div>

          <div class="stack">
            <section class="card"><div class="card-title"><h2>This month</h2></div>
              @if (att(); as a) {
                <div class="stat"><span class="label">Attendance</span><span class="value">{{ a.total ? a.percentage + '%' : '—' }}</span>
                  <span class="hint">{{ a.present }} present · {{ a.absent }} absent · {{ a.late }} late · {{ a.halfDay }} half days</span></div>
              }
              @if (fee(); as f) { <div class="stat top"><span class="label">Fees pending</span><span class="value">{{ inr(f.pending) }}</span><span class="hint">of {{ inr(f.total) }}</span></div> }
            </section>

            <section class="card"><div class="card-title"><h2>Parents and guardians</h2></div>
              <div class="list">
                @for (p of s.parents; track p.parentId) {
                  <div class="list-item"><span>{{ p.name }}<br /><small class="muted">{{ p.relation }}{{ auth.has('ADMIN') && p.phone ? ' · ' + p.phone : '' }}</small></span>
                    @if (auth.has('ADMIN')) { <button class="btn sm danger" (click)="unlink(p.parentId)">Remove</button> }</div>
                } @empty { <p class="muted">No parent linked yet.</p> }
              </div>
              @if (auth.has('ADMIN')) {
                <div class="top">
                  <label class="small muted" for="ps">Link a parent</label>
                  <input id="ps" class="input" type="search" placeholder="Search parents by name or code" (input)="searchParents($any($event.target).value)" />
                  @for (p of found(); track p.id) { <div class="list-item"><span>{{ p.name }} <small class="muted">{{ p.parentCode }}</small></span><button class="btn sm" (click)="link(p.id)">Link</button></div> }
                </div>
              }
            </section>
          </div>
        </div>
      } @else { <p class="empty">Loading…</p> }
    </div>`,
  styles: [`.kv { display: grid; grid-template-columns: 140px 1fr; gap: 8px 12px; margin: 0; } dt { color: var(--text-2); } dd { margin: 0; } .top { margin-top: 14px; }`],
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
