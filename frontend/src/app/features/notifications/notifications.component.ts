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
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css',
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
