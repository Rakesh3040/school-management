import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { ApiService } from './api.service';
import { Option } from './models';

export type LookupKind = 'years' | 'classes' | 'sections' | 'subjects' | 'teachers';

/** Reference data (classes, sections...) is small and slow-changing, so it is fetched once per session. */
@Injectable({ providedIn: 'root' })
export class LookupService {
  private api = inject(ApiService);
  private cache = new Map<LookupKind, Observable<Option[]>>();

  get(kind: LookupKind): Observable<Option[]> {
    let o = this.cache.get(kind);
    if (!o) {
      o = (kind === 'teachers'
        ? this.api.get<any[]>('/teachers/options').pipe(map(list => list.map(t => ({ id: t.id, label: `${t.name} (${t.employeeCode})` }))))
        : this.api.get<Option[]>(`/${kind === 'years' ? 'academic-years' : kind}/options`)
      ).pipe(shareReplay(1));
      this.cache.set(kind, o);
    }
    return o;
  }

  invalidate() { this.cache.clear(); }
}
