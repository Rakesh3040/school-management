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
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Fees</h1><p class="muted">{{ admin() ? 'Invoices and payments.' : 'Fee invoices, payments and receipts.' }}</p></div>
        @if (admin()) { <a class="btn" routerLink="/fee-structures">Fee structures</a> }</header>

      @if (summary(); as s) {
        <div class="grid c4 mb">
          <div class="card stat"><span class="label">Total fees</span><span class="value">{{ inr(s.total) }}</span></div>
          <div class="card stat"><span class="label">Paid</span><span class="value">{{ inr(s.paid) }}</span></div>
          <div class="card stat"><span class="label">Pending</span><span class="value">{{ inr(s.pending) }}</span></div>
        </div>
      }
      @if (admin()) {
        <section class="card toolbar">
          <select class="input filter" aria-label="Class" (change)="setClass($any($event.target).value)"><option value="">All classes</option>@for (c of classes(); track c.id) { <option [value]="c.id">Class {{ c.label }}</option> }</select>
          <select class="input filter" aria-label="Status" (change)="setStatus($any($event.target).value)"><option value="">Any status</option><option value="PENDING">Pending</option><option value="PARTIAL">Partly paid</option><option value="PAID">Paid</option></select>
        </section>
      }

      <section class="card flush" [class.dim]="loading()">
        <div class="table-wrap cardify"><table class="table">
          <thead><tr><th>Invoice</th>@if (admin()) { <th>Student</th> }<th>Fee</th><th>Amount</th><th>Paid</th><th>Pending</th><th>Due</th><th>Status</th><th class="right">Actions</th></tr></thead>
          <tbody>@for (i of rows(); track i.id) {
            <tr><td>{{ i.invoiceNumber }}</td>@if (admin()) { <td>{{ i.studentName }}</td> }<td>{{ i.description }}</td><td>{{ inr(i.amount) }}</td><td>{{ inr(i.paidAmount) }}</td><td>{{ inr(i.pending) }}</td>
              <td>{{ i.dueDate ? (i.dueDate | date: 'd MMM y') : '—' }}</td><td><app-badge [value]="i.status" /></td>
              <td class="actions"><button class="btn sm" (click)="history(i)">Payments</button>@if (admin() && i.status !== 'PAID') { <button class="btn sm primary" (click)="openPay(i)">Record payment</button> }</td></tr>
          } @empty { <tr><td colspan="9" class="empty">{{ loading() ? 'Loading…' : 'No invoices.' }}</td></tr> }</tbody></table></div>
        <div class="cards-only list-cards">@for (i of rows(); track i.id) {
          <article class="rec"><h3>{{ i.description }}</h3>@if (admin()) { <span class="muted">{{ i.studentName }}</span> }
            <div class="kv"><span class="muted">Amount</span><span>{{ inr(i.amount) }}</span></div><div class="kv"><span class="muted">Pending</span><span>{{ inr(i.pending) }}</span></div>
            <div class="kv"><span class="muted">Status</span><app-badge [value]="i.status" /></div>
            <div class="row"><button class="btn sm" (click)="history(i)">Payments</button>@if (admin() && i.status !== 'PAID') { <button class="btn sm primary" (click)="openPay(i)">Record payment</button> }</div></article>
        } @empty { <p class="empty">No invoices.</p> }</div>
        <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="pages()" (pageChange)="page.set($event); load()" (sizeChange)="size.set($event); page.set(0); load()" />
      </section>
    </div>

    @if (paying(); as inv) {
      <app-modal [title]="'Record payment · ' + inv.invoiceNumber" (closed)="paying.set(null)">
        <p class="muted mb">{{ inv.studentName }} · pending {{ inr(inv.pending) }}</p>
        <form [formGroup]="payForm" (ngSubmit)="pay(inv)" id="pay-form" novalidate>
          <div class="field"><label for="p1">Amount (₹) *</label><input id="p1" class="input" type="number" min="0.01" [max]="inv.pending" step="0.01" formControlName="amount" /></div>
          <div class="field"><label for="p2">Payment mode *</label><select id="p2" class="input" formControlName="paymentMode"><option>CASH</option><option>UPI</option><option>CARD</option><option>CHEQUE</option><option>BANK_TRANSFER</option></select></div>
          <div class="field"><label for="p3">Reference</label><input id="p3" class="input" formControlName="reference" placeholder="Transaction or cheque number" /></div>
        </form>
        <ng-container footer><button class="btn" type="button" (click)="paying.set(null)">Cancel</button><button class="btn primary" type="submit" form="pay-form" [disabled]="payForm.invalid || busy()">Record payment</button></ng-container>
      </app-modal>
    }

    @if (hist(); as h) {
      <app-modal [title]="'Payments · ' + h.inv.invoiceNumber" (closed)="hist.set(null)">
        @for (p of h.items; track p.id) {
          <div class="list-item"><span>{{ p.receiptNumber }}<br /><small class="muted">{{ p.paidOn | date: 'd MMM y, h:mm a' }} · {{ p.paymentMode }}</small></span>
            <span><strong>{{ inr(p.amount) }}</strong> <button class="btn sm" (click)="receipt(p.id)">Receipt</button></span></div>
        } @empty { <p class="muted">No payments yet.</p> }
      </app-modal>
    }

    @if (rc(); as r) {
      <app-modal title="Fee receipt" (closed)="rc.set(null)">
        <div class="receipt">
          <h2>{{ r.schoolName }}</h2><p class="muted">Receipt {{ r.receiptNumber }} · {{ r.paidOn | date: 'd MMM y, h:mm a' }}</p>
          <dl><dt>Student</dt><dd>{{ r.studentName }} ({{ r.admissionNumber }})</dd><dt>Invoice</dt><dd>{{ r.invoiceNumber }} · {{ r.description }}</dd>
            <dt>Paid now</dt><dd><strong>{{ inr(r.amount) }}</strong> by {{ r.paymentMode }}{{ r.reference ? ' (' + r.reference + ')' : '' }}</dd>
            <dt>Invoice total</dt><dd>{{ inr(r.invoiceTotal) }}</dd><dt>Paid so far</dt><dd>{{ inr(r.invoicePaid) }}</dd><dt>Balance</dt><dd>{{ inr(r.invoicePending) }}</dd></dl>
        </div>
        <ng-container footer><button class="btn" (click)="rc.set(null)">Close</button><button class="btn primary" (click)="print()">Print</button></ng-container>
      </app-modal>
    }`,
  styles: [`
    .mb { margin-bottom: 14px; } .dim { opacity: .65; } .toolbar { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; padding: 12px; } .filter { flex: 1 1 170px; width: auto; }
    .list-cards { padding: 4px 12px; } .rec { padding: 14px 4px; border-top: 1px solid var(--border); display: grid; gap: 6px; } .rec:first-child { border-top: 0; } .kv { display: flex; justify-content: space-between; }
    .receipt dl { display: grid; grid-template-columns: 110px 1fr; gap: 6px 12px; margin: 14px 0 0; } dt { color: var(--text-2); } dd { margin: 0; }
  `],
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
