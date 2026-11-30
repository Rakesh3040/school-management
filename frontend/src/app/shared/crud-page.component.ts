import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { LookupService } from '../core/lookup.service';
import { Option, Page } from '../core/models';
import { ToastService } from '../core/toast.service';
import { BadgeComponent } from './badge.component';
import { ColumnConfig, CrudConfig, CrudContext, FieldConfig, FilterConfig } from './crud.types';
import { ConfirmService } from './feedback';
import { IconComponent } from './icon.component';
import { ModalComponent } from './modal.component';
import { PagerComponent } from './pager.component';

/**
 * Config-driven list screen: server-side paging, sorting, search and filters, a responsive
 * table/card layout and an add/edit dialog. Nothing is filtered or sorted in the browser.
 */
@Component({
  selector: 'app-crud-page',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, RouterLink, BadgeComponent, IconComponent, ModalComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crud-page.component.html',
  styleUrl: './crud-page.component.css',
})
export class CrudPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);

  cfg!: CrudConfig;
  readonly rows = signal<any[]>([]);
  readonly total = signal(0);
  readonly totalPages = signal(0);
  readonly page = signal(0);
  readonly size = signal(25);
  readonly loading = signal(false);
  readonly sort = signal<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  readonly filterValues = signal<Record<string, any>>({});
  readonly filterOptions = signal<Record<string, Option[]>>({});
  readonly fieldOptions = signal<Record<string, Option[]>>({});
  readonly colLabels = signal<Record<string, Map<number, string>>>({});
  readonly formOpen = signal(false);
  readonly saving = signal(false);
  readonly editing = signal<any | null>(null);
  readonly searchCtl = new FormControl('', { nonNullable: true });
  form = new FormGroup<Record<string, FormControl>>({});

  readonly ctx = (): CrudContext => ({ router: this.router, api: this.api, toast: this.toast, reload: () => this.load() });

  ngOnInit() {
    this.cfg = this.route.snapshot.data['config'] as CrudConfig;
    const [key, dir] = (this.cfg.defaultSort ?? '').split(',');
    if (key) this.sort.set({ key, dir: dir === 'desc' ? 'desc' : 'asc' });
    for (const f of this.cfg.filters ?? []) if (f.lookup) this.lookups.get(f.lookup).subscribe(o => this.filterOptions.update(m => ({ ...m, [f.key]: o })));
    for (const c of this.cfg.columns) if (c.lookup) this.lookups.get(c.lookup).subscribe(o => this.colLabels.update(m => ({ ...m, [c.key]: new Map(o.map(x => [x.id, x.label])) })));
    const q = this.route.snapshot.queryParamMap.get('search');
    if (q) this.searchCtl.setValue(q, { emitEvent: false });
    this.searchCtl.valueChanges.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => { this.page.set(0); this.load(); });
    this.load();
  }

  can(kind: 'create' | 'edit' | 'remove'): boolean {
    const roles = this.cfg[kind];
    return !!roles && this.auth.has(...roles);
  }

  headerLinks() { return (this.cfg.headerLinks ?? []).filter(l => !l.roles || this.auth.has(...l.roles)); }
  rowActions(row: any) { return (this.cfg.rowActions ?? []).filter(a => !a.show || a.show(row)); }
  hasRowActions() { return this.can('edit') || this.can('remove') || (this.cfg.rowActions?.length ?? 0) > 0; }

  load() {
    this.loading.set(true);
    const s = this.sort();
    const params: Record<string, any> = { ...this.filterValues(), search: this.searchCtl.value.trim() };
    if (this.cfg.paged !== false) {
      params['page'] = this.page();
      params['size'] = this.size();
      if (s) params['sort'] = `${s.key},${s.dir}`;
    }
    this.api.get<Page<any> | any[]>(this.cfg.endpoint, params).subscribe({
      next: res => {
        if (Array.isArray(res)) { this.rows.set(res); this.total.set(res.length); this.totalPages.set(1); }
        else { this.rows.set(res.content); this.total.set(res.totalElements); this.totalPages.set(res.totalPages); }
        this.loading.set(false);
      },
      error: () => { this.rows.set([]); this.loading.set(false); },
    });
  }

  toggleSort(col: ColumnConfig) {
    if (!col.sort) return;
    const cur = this.sort();
    this.sort.set(cur?.key === col.sort ? { key: col.sort, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key: col.sort, dir: 'asc' });
    this.page.set(0);
    this.load();
  }

  sortMark(col: ColumnConfig) {
    const s = this.sort();
    return s && s.key === col.sort ? (s.dir === 'asc' ? ' ▲' : ' ▼') : '';
  }

  setFilter(f: FilterConfig, raw: string) {
    const value = raw === '' ? null : isNaN(Number(raw)) ? raw : Number(raw);
    this.filterValues.update(m => {
      const next = { ...m, [f.key]: value };
      for (const other of this.cfg.filters ?? []) if (other.dependsOn === f.key) next[other.key] = null;
      return next;
    });
    this.page.set(0);
    this.load();
  }

  filterChoices(f: FilterConfig): { value: any; label: string }[] {
    if (f.options) return f.options;
    let list = this.filterOptions()[f.key] ?? [];
    if (f.dependsOn) {
      const parent = this.filterValues()[f.dependsOn];
      list = parent ? list.filter(o => o.parentId === parent) : [];
    }
    return list.map(o => ({ value: o.id, label: o.label }));
  }

  cell(row: any, col: ColumnConfig): any {
    if (col.get) return col.get(row);
    if (col.lookup) {
      const id = row[col.key];
      return id === null || id === undefined ? (col.emptyLabel ?? '—') : (this.colLabels()[col.key]?.get(id) ?? '…');
    }
    return row[col.key];
  }

  // ------------------------------------------------------------ add / edit
  openCreate() {
    this.editing.set(null);
    this.buildForm({});
    this.formOpen.set(true);
  }

  openEdit(row: any) {
    const show = (data: any) => { this.editing.set(row); this.buildForm(this.cfg.toForm ? this.cfg.toForm(data) : data); this.formOpen.set(true); };
    if (this.cfg.detailOnEdit) this.api.get<any>(`${this.cfg.endpoint}/${row.id}`).subscribe(show);
    else show(row);
  }

  private buildForm(values: any) {
    const group: Record<string, FormControl> = {};
    for (const f of this.cfg.fields) {
      const v: ValidatorsList = [];
      if (f.required) v.push(f.type === 'checkbox' ? Validators.requiredTrue : Validators.required);
      if (f.type === 'email') v.push(Validators.email);
      if (f.min !== undefined) v.push(Validators.min(f.min));
      if (f.max !== undefined) v.push(Validators.max(f.max));
      if (f.pattern) v.push(Validators.pattern(f.pattern));
      const initial = values[f.key] ?? f.default ?? (f.type === 'checkbox' ? false : (f.type === 'select' ? null : ''));
      group[f.key] = new FormControl(initial, v);
    }
    this.form = new FormGroup(group);
    for (const f of this.cfg.fields) {
      if (f.lookup && !this.fieldOptions()[f.key]) this.lookups.get(f.lookup).subscribe(o => this.fieldOptions.update(m => ({ ...m, [f.key]: o })));
      if (f.dependsOn) this.form.controls[f.dependsOn].valueChanges.subscribe(() => this.form.controls[f.key].setValue(null));
    }
  }

  fieldChoices(f: FieldConfig): { value: any; label: string }[] {
    if (f.options) return f.options;
    let list = this.fieldOptions()[f.key] ?? [];
    if (f.dependsOn) {
      const parent = this.form.controls[f.dependsOn]?.value;
      list = parent ? list.filter(o => o.parentId === parent) : [];
    }
    return list.map(o => ({ value: o.id, label: o.label }));
  }

  invalid(f: FieldConfig) { const c = this.form.controls[f.key]; return c.invalid && (c.touched || c.dirty); }

  save() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const payload = this.buildPayload();
    const editing = this.editing();
    this.saving.set(true);
    const req = editing ? this.api.put(`${this.cfg.endpoint}/${editing.id}`, payload) : this.api.post(this.cfg.endpoint, payload);
    req.subscribe({
      next: res => { this.saving.set(false); this.formOpen.set(false); this.lookups.invalidate(); this.toast.ok(res.message || 'Saved'); this.load(); },
      error: err => { this.saving.set(false); this.toast.error(errorMessage(err)); },
    });
  }

  private buildPayload() {
    const out: Record<string, any> = {};
    for (const f of this.cfg.fields) {
      let v = this.form.controls[f.key].value;
      if (typeof v === 'string') v = v.trim();
      if (v === '') v = null;
      if (f.type === 'number' && v !== null) v = Number(v);
      out[f.key] = v;
    }
    return this.cfg.toPayload ? this.cfg.toPayload(out) : out;
  }

  async remove(row: any) {
    if (!(await this.confirm.ask(`Delete this ${this.cfg.entity.toLowerCase()}? This cannot be undone.`))) return;
    this.api.delete(`${this.cfg.endpoint}/${row.id}`).subscribe({
      next: res => { this.lookups.invalidate(); this.toast.ok(res.message || 'Deleted'); this.load(); },
      error: err => this.toast.error(errorMessage(err)),
    });
  }
}

type ValidatorsList = import('@angular/forms').ValidatorFn[];
