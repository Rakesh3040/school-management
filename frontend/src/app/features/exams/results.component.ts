import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { BadgeComponent } from '../../shared/badge.component';

@Component({
  selector: 'app-results',
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head"><div><h1>Results</h1><p class="muted">Published marks and grades.</p></div></header>
      @for (g of groups(); track g.name) {
        <section class="card flush top">
          <div class="head"><h2>{{ g.name }}</h2><span class="muted">{{ g.percent }}% overall</span></div>
          <div class="table-wrap cardify"><table class="table"><thead><tr><th>Subject</th><th>Marks</th><th>Pass mark</th><th>Grade</th><th>Remarks</th></tr></thead>
            <tbody>@for (m of g.items; track m.id) { <tr><td>{{ m.subjectName }}</td><td>{{ m.marksObtained }} / {{ m.maxMarks }}</td><td>{{ m.passMarks }}</td>
              <td><app-badge [value]="m.grade" /></td><td>{{ m.remarks }}</td></tr> }</tbody></table></div>
          <div class="cards-only list-cards">@for (m of g.items; track m.id) { <div class="r"><span>{{ m.subjectName }}</span><span><strong>{{ m.marksObtained }}</strong>/{{ m.maxMarks }} <app-badge [value]="m.grade" /></span></div> }</div>
        </section>
      } @empty { <p class="empty card">No results have been published yet.</p> }
    </div>`,
  styles: [`.top { margin-bottom: 16px; } .head { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; } .list-cards { padding: 0 14px 10px; } .r { display: flex; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--border); }`],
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
