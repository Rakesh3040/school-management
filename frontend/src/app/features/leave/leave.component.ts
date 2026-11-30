import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { ConfirmService } from '../../shared/feedback';
import { ModalComponent } from '../../shared/modal.component';
import { PagerComponent } from '../../shared/pager.component';

@Component({
  selector: 'app-leave',
  imports: [DatePipe, ReactiveFormsModule, BadgeComponent, ModalComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Leave</h1><p class="muted">{{ sub() }}</p></div>
        @if (canApply() && tab() === 'mine') { <button class="btn primary" (click)="openApply()">Apply for leave</button> }</header>

      @if (canApply() && canDecide()) {
        <div class="tabs mb"><button class="tab" [class.active]="tab() === 'mine'" (click)="setTab('mine')">My leave</button>
          <button class="tab" [class.active]="tab() === 'queue'" (click)="setTab('queue')">Approvals</button></div>
      }

      <section class="card flush">
        @for (l of rows(); track l.id) {
          <article class="item">
            <div class="main"><strong>{{ tab() === 'queue' || !canApply() ? l.applicantName + ' · ' : '' }}{{ l.leaveType }}</strong>
              <span class="muted small">{{ l.fromDate | date: 'd MMM' }} – {{ l.toDate | date: 'd MMM y' }}</span><span>{{ l.reason }}</span>
              @if (l.remarks) { <span class="muted small">Reply: {{ l.remarks }}</span> }</div>
            <div class="side"><app-badge [value]="l.status" />
              @if (tab() === 'queue' && l.status === 'PENDING') { <button class="btn sm primary" (click)="decide(l, 'APPROVED')">Approve</button><button class="btn sm danger" (click)="decide(l, 'REJECTED')">Reject</button> }
              @if (tab() === 'mine' && canApply() && l.status === 'PENDING') { <button class="btn sm" (click)="cancel(l)">Cancel</button> }</div>
          </article>
        } @empty { <p class="empty">{{ loading() ? 'Loading…' : 'No leave requests.' }}</p> }
        <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="pages()" (pageChange)="page.set($event); load()" (sizeChange)="size.set($event); page.set(0); load()" />
      </section>
    </div>

    @if (applying()) {
      <app-modal title="Apply for leave" (closed)="applying.set(false)">
        <form [formGroup]="form" (ngSubmit)="apply()" id="lv-form" novalidate><div class="form-grid">
          <div class="field full"><label for="l1">Type *</label><select id="l1" class="input" formControlName="leaveType"><option>Sick</option><option>Casual</option><option>Family event</option><option>Other</option></select></div>
          <div class="field"><label for="l2">From *</label><input id="l2" type="date" class="input" formControlName="fromDate" /></div>
          <div class="field"><label for="l3">To *</label><input id="l3" type="date" class="input" formControlName="toDate" /></div>
          <div class="field full"><label for="l4">Reason *</label><textarea id="l4" class="input" formControlName="reason" maxlength="500"></textarea></div>
          <div class="field full"><label for="l5">Supporting document</label><input id="l5" type="file" (change)="attach($event)" />@if (fileName()) { <span class="muted small">{{ fileName() }}</span> }</div>
        </div></form>
        <ng-container footer><button class="btn" type="button" (click)="applying.set(false)">Cancel</button><button class="btn primary" type="submit" form="lv-form" [disabled]="form.invalid || busy()">Submit request</button></ng-container>
      </app-modal>
    }
    @if (deciding(); as d) {
      <app-modal [title]="(d.status === 'APPROVED' ? 'Approve' : 'Reject') + ' leave'" (closed)="deciding.set(null)">
        <div class="field"><label for="d1">Message to the applicant (optional)</label><textarea id="d1" class="input" [value]="reply()" (input)="reply.set($any($event.target).value)"></textarea></div>
        <ng-container footer><button class="btn" (click)="deciding.set(null)">Cancel</button><button class="btn primary" [disabled]="busy()" (click)="confirmDecision()">{{ d.status === 'APPROVED' ? 'Approve' : 'Reject' }}</button></ng-container>
      </app-modal>
    }`,
  styles: [`.mb { margin-bottom: 14px; } .item { display: flex; justify-content: space-between; gap: 16px; padding: 14px 16px; border-top: 1px solid var(--border); } .item:first-of-type { border-top: 0; }
    .main { display: grid; gap: 3px; } .side { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; } @media (max-width: 700px) { .item { flex-direction: column; } }`],
})
export class LeaveComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);

  readonly canApply = computed(() => this.auth.has('STUDENT', 'TEACHER'));
  readonly canDecide = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly tab = signal<'mine' | 'queue'>(this.auth.has('ADMIN') ? 'queue' : 'mine');
  readonly sub = computed(() => this.auth.has('PARENT') ? 'Leave requests for your child.' : this.auth.has('ADMIN') ? 'Review leave requests.' : this.auth.has('TEACHER') ? 'Your leave, and requests from your class.' : 'Apply for leave and track approval.');
  readonly rows = signal<any[]>([]); readonly total = signal(0); readonly pages = signal(0);
  readonly page = signal(0); readonly size = signal(10); readonly loading = signal(false); readonly busy = signal(false);
  readonly applying = signal(false); readonly deciding = signal<any | null>(null); readonly reply = signal('');
  readonly fileName = signal(''); private fileUrl: string | null = null;
  form = new FormGroup({ leaveType: new FormControl('Sick', { nonNullable: true }), fromDate: new FormControl('', Validators.required), toDate: new FormControl('', Validators.required), reason: new FormControl('', Validators.required) });

  constructor() {
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      untracked(() => { this.page.set(0); this.load(); });
    });
  }

  setTab(t: 'mine' | 'queue') { this.tab.set(t); this.page.set(0); this.load(); }

  load() {
    const path = this.auth.has('PARENT') ? `/leaves/student/${this.kids.selectedId()}` : this.tab() === 'mine' ? '/leaves/mine' : '/leaves';
    this.loading.set(true);
    this.api.page<any>(path, { page: this.page(), size: this.size() }).subscribe({
      next: (p: Page<any>) => { this.rows.set(p.content); this.total.set(p.totalElements); this.pages.set(p.totalPages); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  openApply() { this.form.reset({ leaveType: 'Sick' }); this.fileUrl = null; this.fileName.set(''); this.applying.set(true); }
  attach(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (f) this.api.upload('/files', f).subscribe({ next: r => { this.fileUrl = r.url; this.fileName.set(r.fileName); }, error: e => this.toast.error(errorMessage(e, 'Could not upload the file')) });
  }
  apply() {
    this.busy.set(true);
    this.api.post('/leaves', { ...this.form.getRawValue(), attachmentUrl: this.fileUrl }).subscribe({
      next: r => { this.busy.set(false); this.applying.set(false); this.toast.ok(r.message); this.load(); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
  decide(l: any, status: 'APPROVED' | 'REJECTED') { this.reply.set(''); this.deciding.set({ id: l.id, status }); }
  confirmDecision() {
    const d = this.deciding(); if (!d) return;
    this.busy.set(true);
    this.api.post(`/leaves/${d.id}/decision`, { status: d.status, remarks: this.reply() || null }).subscribe({
      next: r => { this.busy.set(false); this.deciding.set(null); this.toast.ok(r.message); this.load(); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
  async cancel(l: any) {
    if (!(await this.confirm.ask('Cancel this leave request?', 'Cancel request'))) return;
    this.api.post(`/leaves/${l.id}/cancel`).subscribe({ next: r => { this.toast.ok(r.message); this.load(); }, error: e => this.toast.error(errorMessage(e)) });
  }
}
