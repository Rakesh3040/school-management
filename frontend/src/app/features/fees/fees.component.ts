import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { LookupService } from '../../core/lookup.service';
import { Option, Page } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { BadgeComponent } from '../../shared/badge.component';
import { inr } from '../../shared/format';
import { ModalComponent } from '../../shared/modal.component';
import { PagerComponent } from '../../shared/pager.component';

@Component({
  selector: 'app-fees',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, BadgeComponent, ModalComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fees.component.html',
  styleUrl: './fees.component.css'
})
export class FeesComponent {
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);
  readonly inr = inr;
  readonly admin = computed(() => this.auth.has('ADMIN'));

  readonly rows = signal<any[]>([]); readonly total = signal(0); readonly pages = signal(0);
  readonly page = signal(0); readonly size = signal(10); readonly loading = signal(false);
  readonly summary = signal<any | null>(null); readonly classes = signal<Option[]>([]);
  private classId: number | null = null; private status = '';
  readonly paying = signal<any | null>(null); readonly hist = signal<{ inv: any; items: any[] } | null>(null); readonly rc = signal<any | null>(null);
  readonly busy = signal(false);
  payForm = new FormGroup({ amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]), paymentMode: new FormControl('CASH', { nonNullable: true }), reference: new FormControl('') });

  constructor() {
    if (this.admin()) this.lookups.get('classes').subscribe(o => this.classes.set(o));
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      untracked(() => { this.page.set(0); this.load(); if (role !== 'ADMIN') this.api.get<any>('/fees/summary', { studentId: this.kids.studentParam() }).subscribe(s => this.summary.set(s)); });
    });
  }

  setClass(v: string) { this.classId = v ? +v : null; this.page.set(0); this.load(); }
  setStatus(v: string) { this.status = v; this.page.set(0); this.load(); }

  load() {
    this.loading.set(true);
    this.api.page<any>('/fees/invoices', { page: this.page(), size: this.size(), status: this.status, classId: this.classId, studentId: this.kids.studentParam(), sort: 'dueDate,asc' }).subscribe({
      next: (p: Page<any>) => { this.rows.set(p.content); this.total.set(p.totalElements); this.pages.set(p.totalPages); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  openPay(inv: any) { this.payForm.reset({ amount: inv.pending, paymentMode: 'CASH' }); this.paying.set(inv); }
  pay(inv: any) {
    this.busy.set(true);
    this.api.post(`/fees/invoices/${inv.id}/payments`, this.payForm.getRawValue()).subscribe({
      next: r => { this.busy.set(false); this.paying.set(null); this.toast.ok(r.message); this.load(); }, error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }
  history(inv: any) { this.api.get<any[]>(`/fees/invoices/${inv.id}/payments`).subscribe(items => this.hist.set({ inv, items })); }
  receipt(id: number) { this.api.get<any>(`/fees/receipts/${id}`).subscribe(r => this.rc.set(r)); }
  print() { window.print(); }
}
