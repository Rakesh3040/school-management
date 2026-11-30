import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { Child } from './models';

/** Parent child-selector state. Students resolve to themselves on the server, so they never need this. */
@Injectable({ providedIn: 'root' })
export class ChildrenService {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  readonly children = signal<Child[]>([]);
  readonly selectedId = signal<number | null>(null);
  readonly selected = computed(() => this.children().find(c => c.studentId === this.selectedId()) ?? null);
  /** Value to send as ?studentId=. Undefined for everyone except parents. */
  readonly studentParam = computed<number | undefined>(() => this.auth.role() === 'PARENT' ? this.selectedId() ?? undefined : undefined);

  load() {
    if (this.auth.role() !== 'PARENT') return;
    this.api.get<Child[]>('/parents/me/children').subscribe(list => {
      this.children.set(list);
      const saved = Number(localStorage.getItem('sms.child'));
      this.selectedId.set(list.find(c => c.studentId === saved)?.studentId ?? list[0]?.studentId ?? null);
    });
  }

  select(id: number) {
    this.selectedId.set(id);
    localStorage.setItem('sms.child', String(id));
  }
}
