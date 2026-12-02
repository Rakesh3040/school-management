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
  templateUrl: './leave.component.html',
  styleUrl: './leave.component.css'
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
