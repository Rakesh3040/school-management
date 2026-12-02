import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { BadgeComponent } from '../../shared/badge.component';

@Component({
  selector: 'app-results',
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './results.component.html',
  styleUrl: './results.component.css'
})
export class ResultsComponent {
  private api = inject(ApiService);
  private kids = inject(ChildrenService);
  private auth = inject(AuthService);
  readonly rows = signal<any[]>([]);
  readonly groups = computed(() => {
    const m = new Map<string, any[]>();
    for (const r of this.rows()) (m.get(r.examName) ?? m.set(r.examName, []).get(r.examName)!).push(r);
    return [...m.entries()].map(([name, items]) => {
      const got = items.reduce((s, i) => s + Number(i.marksObtained ?? 0), 0), max = items.reduce((s, i) => s + i.maxMarks, 0);
      return { name, items, percent: max ? Math.round((got * 1000) / max) / 10 : 0 };
    });
  });

  constructor() {
    effect(() => {
      const child = this.kids.selectedId();
      if (this.auth.role() === 'PARENT' && child === null) return;
      untracked(() => this.api.get<any[]>('/marks', { studentId: this.auth.role() === 'PARENT' ? child : null }).subscribe(r => this.rows.set(r)));
    });
  }
}
