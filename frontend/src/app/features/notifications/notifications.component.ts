import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { Page } from '../../core/models';
import { BadgeComponent } from '../../shared/badge.component';
import { PagerComponent } from '../../shared/pager.component';

@Component({
  selector: 'app-notifications',
  imports: [DatePipe, BadgeComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Notifications</h1></div>
        <div class="row"><label class="check"><input type="checkbox" [checked]="unreadOnly()" (change)="toggle($any($event.target).checked)" /> Unread only</label>
          <button class="btn" (click)="readAll()">Mark all as read</button></div></header>
      <section class="card flush">
        @for (n of rows(); track n.id) {
          <button class="n" [class.unread]="!n.read" (click)="read(n)">
            <span class="t"><strong>{{ n.title }}</strong><span>{{ n.message }}</span></span>
            <span class="m"><app-badge [value]="n.type" /><small class="muted">{{ n.createdAt | date: 'd MMM, h:mm a' }}</small></span>
          </button>
        } @empty { <p class="empty">{{ unreadOnly() ? 'You have no unread notifications.' : 'No notifications yet.' }}</p> }
        <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="pages()" (pageChange)="page.set($event); load()" (sizeChange)="size.set($event); page.set(0); load()" />
      </section>
    </div>`,
  styles: [`
    .n { display: flex; width: 100%; justify-content: space-between; gap: 16px; text-align: left; padding: 14px 16px; border: 0; border-top: 1px solid var(--border); background: #fff; cursor: pointer; }
    .n:first-of-type { border-top: 0; } .n.unread { background: var(--navy-soft); } .t { display: grid; gap: 2px; } .m { display: grid; gap: 4px; justify-items: end; white-space: nowrap; }
  `],
})
export class NotificationsComponent {
  private api = inject(ApiService);
  readonly rows = signal<any[]>([]); readonly total = signal(0); readonly pages = signal(0);
  readonly page = signal(0); readonly size = signal(10); readonly unreadOnly = signal(false);
  constructor() { this.load(); }
  load() {
    this.api.page<any>('/notifications', { page: this.page(), size: this.size(), unreadOnly: this.unreadOnly() }).subscribe((p: Page<any>) => { this.rows.set(p.content); this.total.set(p.totalElements); this.pages.set(p.totalPages); });
  }
  toggle(v: boolean) { this.unreadOnly.set(v); this.page.set(0); this.load(); }
  read(n: any) { if (!n.read) this.api.post(`/notifications/${n.id}/read`).subscribe(() => this.rows.update(r => r.map(x => (x.id === n.id ? { ...x, read: true } : x)))); }
  readAll() { this.api.post('/notifications/read-all').subscribe(() => this.load()); }
}
