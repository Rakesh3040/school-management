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
import { ConfirmService } from '../../shared/feedback';
import { ModalComponent } from '../../shared/modal.component';
import { PagerComponent } from '../../shared/pager.component';
import { downloadFile } from './download';

@Component({
  selector: 'app-assignments',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, BadgeComponent, ModalComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>Assignments</h1><p class="muted">{{ sub() }}</p></div>
        @if (staff()) { <button class="btn primary" (click)="openCreate()">New assignment</button> }
      </header>

      <section class="card toolbar"><input class="input" type="search" placeholder="Search by title" aria-label="Search assignments" (input)="search($any($event.target).value)" /></section>

      <section class="card flush" [class.dim]="loading()">
        @for (a of rows(); track a.id) {
          <article class="item">
            <div class="main">
              <h3>@if (staff()) { <a [routerLink]="['/assignments', a.id]">{{ a.title }}</a> } @else { {{ a.title }} }</h3>
              <p class="muted small">{{ a.subjectName }} · Class {{ a.className }}-{{ a.sectionName }} · Due {{ a.dueDate | date: 'd MMM y' }} · {{ a.maxMarks }} marks</p>
              @if (a.description) { <p class="desc">{{ a.description }}</p> }
              @if (a.attachmentUrl) { <button class="linkbtn" (click)="open(a.attachmentUrl)">Download attachment</button> }
            </div>
            <div class="side">
              @if (!staff()) {
                <app-badge [value]="a.submissionStatus" />
                @if (a.marks !== null) { <strong>{{ a.marks }}/{{ a.maxMarks }}</strong> }
                @if (isStudent() && canSubmit(a)) { <button class="btn sm primary" (click)="openSubmit(a)">{{ a.submissionStatus === 'ASSIGNED' ? 'Submit' : 'Resubmit' }}</button> }
              } @else {
                <a class="btn sm" [routerLink]="['/assignments', a.id]">Submissions</a>
                <button class="btn sm danger" (click)="remove(a)">Delete</button>
              }
            </div>
          </article>
        } @empty { <p class="empty">{{ loading() ? 'Loading…' : 'No assignments yet.' }}</p> }
        <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="pages()" (pageChange)="page.set($event); load()" (sizeChange)="size.set($event); page.set(0); load()" />
      </section>
    </div>

    @if (creating()) {
      <app-modal title="New assignment" [wide]="true" (closed)="creating.set(false)">
        <form [formGroup]="form" (ngSubmit)="create()" id="as-form" novalidate>
          <div class="form-grid">
            <div class="field full"><label for="a1">Title *</label><input id="a1" class="input" formControlName="title" /></div>
            <div class="field full"><label for="a2">Instructions</label><textarea id="a2" class="input" formControlName="description"></textarea></div>
            <div class="field"><label for="a3">Class *</label><select id="a3" class="input" formControlName="classId"><option [ngValue]="null">Select…</option>@for (c of classes(); track c.id) { <option [ngValue]="c.id">{{ c.label }}</option> }</select></div>
            <div class="field"><label for="a4">Section *</label><select id="a4" class="input" formControlName="sectionId"><option [ngValue]="null">Select…</option>@for (s of formSections(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }</select></div>
            <div class="field"><label for="a5">Subject *</label><select id="a5" class="input" formControlName="subjectId"><option [ngValue]="null">Select…</option>@for (s of subjects(); track s.id) { <option [ngValue]="s.id">{{ s.label }}</option> }</select></div>
            @if (auth.has('ADMIN')) { <div class="field"><label for="a6">Teacher *</label><select id="a6" class="input" formControlName="teacherId"><option [ngValue]="null">Select…</option>@for (t of teachers(); track t.id) { <option [ngValue]="t.id">{{ t.label }}</option> }</select></div> }
            <div class="field"><label for="a7">Due date *</label><input id="a7" type="date" class="input" formControlName="dueDate" /></div>
            <div class="field"><label for="a8">Maximum marks *</label><input id="a8" type="number" min="1" max="1000" class="input" formControlName="maxMarks" /></div>
            <div class="field full"><label for="a9">Attachment</label><input id="a9" type="file" (change)="attach($event)" />@if (attachName()) { <span class="muted small">{{ attachName() }}</span> }</div>
          </div>
        </form>
        <ng-container footer><button class="btn" type="button" (click)="creating.set(false)">Cancel</button>
          <button class="btn primary" type="submit" form="as-form" [disabled]="form.invalid || busy()">{{ busy() ? 'Saving…' : 'Create assignment' }}</button></ng-container>
      </app-modal>
    }

    @if (submitting(); as a) {
      <app-modal [title]="'Submit: ' + a.title" (closed)="submitting.set(null)">
        <form [formGroup]="subForm" (ngSubmit)="submit(a)" id="sub-form">
          <div class="field"><label for="s1">Note to your teacher</label><textarea id="s1" class="input" formControlName="remarks"></textarea></div>
          <div class="field"><label for="s2">Attach your work</label><input id="s2" type="file" (change)="attachSub($event)" />@if (subName()) { <span class="muted small">{{ subName() }}</span> }</div>
          <p class="muted small">You can resubmit until your teacher grades it.</p>
        </form>
        <ng-container footer><button class="btn" type="button" (click)="submitting.set(null)">Cancel</button>
          <button class="btn primary" type="submit" form="sub-form" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Submit' }}</button></ng-container>
      </app-modal>
    }`,
  styles: [`
    .toolbar { margin-bottom: 14px; padding: 12px; } .dim { opacity: .65; }
    .item { display: flex; gap: 16px; justify-content: space-between; align-items: flex-start; padding: 14px 16px; border-top: 1px solid var(--border); }
    .item:first-of-type { border-top: 0; } .main { min-width: 0; display: grid; gap: 4px; } .desc { white-space: pre-line; }
    .side { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
    .linkbtn { background: none; border: 0; color: var(--navy-2); text-decoration: underline; cursor: pointer; padding: 0; justify-self: start; }
    @media (max-width: 700px) { .item { flex-direction: column; } .side { justify-content: flex-start; } }
  `],
})
export class AssignmentsComponent {
  private api = inject(ApiService);
  private lookups = inject(LookupService);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmService);
  private kids = inject(ChildrenService);
  readonly auth = inject(AuthService);

  readonly staff = computed(() => this.auth.has('ADMIN', 'TEACHER'));
  readonly isStudent = computed(() => this.auth.has('STUDENT'));
  readonly sub = computed(() => this.staff() ? 'Create work for your classes and grade submissions.' : this.isStudent() ? 'Work your teachers have set for you.' : 'Your child’s assignments and their status.');
  readonly rows = signal<any[]>([]); readonly total = signal(0); readonly pages = signal(0);
  readonly page = signal(0); readonly size = signal(10); readonly loading = signal(false);
  private term = ''; private timer: any;

  readonly creating = signal(false); readonly submitting = signal<any | null>(null); readonly busy = signal(false);
  readonly classes = signal<Option[]>([]); private sections = signal<Option[]>([]);
  readonly subjects = signal<Option[]>([]); readonly teachers = signal<Option[]>([]);
  readonly formClass = signal<number | null>(null);
  readonly formSections = computed(() => this.sections().filter(s => s.parentId === this.formClass()));
  readonly attachName = signal(''); readonly subName = signal('');
  private attachUrl: string | null = null; private subUrl: string | null = null;

  form = new FormGroup({
    title: new FormControl('', Validators.required), description: new FormControl(''),
    classId: new FormControl<number | null>(null, Validators.required), sectionId: new FormControl<number | null>(null, Validators.required),
    subjectId: new FormControl<number | null>(null, Validators.required), teacherId: new FormControl<number | null>(null),
    dueDate: new FormControl('', Validators.required), maxMarks: new FormControl(20, [Validators.required, Validators.min(1), Validators.max(1000)]),
  });
  subForm = new FormGroup({ remarks: new FormControl('') });

  constructor() {
    if (this.staff()) {
      this.lookups.get('classes').subscribe(o => this.classes.set(o));
      this.lookups.get('sections').subscribe(o => this.sections.set(o));
      this.lookups.get('subjects').subscribe(o => this.subjects.set(o));
      if (this.auth.has('ADMIN')) this.lookups.get('teachers').subscribe(o => this.teachers.set(o));
    }
    this.form.controls.classId.valueChanges.subscribe(v => { this.formClass.set(v); this.form.controls.sectionId.setValue(null); });
    effect(() => {
      const role = this.auth.role(), child = this.kids.selectedId();
      if (role === 'PARENT' && child === null) return;
      untracked(() => { this.page.set(0); this.load(); });
    });
  }

  canSubmit(a: any) { return a.submissionStatus !== 'GRADED'; }
  search(v: string) { clearTimeout(this.timer); this.timer = setTimeout(() => { this.term = v.trim(); this.page.set(0); this.load(); }, 350); }

  load() {
    this.loading.set(true);
    this.api.page<any>('/assignments', { page: this.page(), size: this.size(), search: this.term, studentId: this.kids.studentParam() }).subscribe({
      next: (p: Page<any>) => { this.rows.set(p.content); this.total.set(p.totalElements); this.pages.set(p.totalPages); this.loading.set(false); },
      error: () => this.loading.set(false) });
  }

  openCreate() { this.form.reset({ maxMarks: 20 }); this.attachUrl = null; this.attachName.set(''); this.creating.set(true); }
  openSubmit(a: any) { this.subForm.reset(); this.subUrl = null; this.subName.set(''); this.submitting.set(a); }

  attach(ev: Event) { this.upload(ev, (url, name) => { this.attachUrl = url; this.attachName.set(name); }); }
  attachSub(ev: Event) { this.upload(ev, (url, name) => { this.subUrl = url; this.subName.set(name); }); }
  private upload(ev: Event, done: (url: string, name: string) => void) {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (!f) return;
    this.api.upload('/files', f).subscribe({ next: r => done(r.url, r.fileName), error: e => this.toast.error(errorMessage(e, 'Could not upload the file')) });
  }

  create() {
    if (this.form.invalid) return;
    this.busy.set(true);
    this.api.post('/assignments', { ...this.form.getRawValue(), attachmentUrl: this.attachUrl }).subscribe({
      next: r => { this.busy.set(false); this.creating.set(false); this.toast.ok(r.message); this.load(); },
      error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }

  submit(a: any) {
    this.busy.set(true);
    this.api.post(`/assignments/${a.id}/submit`, { remarks: this.subForm.value.remarks, attachmentUrl: this.subUrl }).subscribe({
      next: r => { this.busy.set(false); this.submitting.set(null); this.toast.ok(r.message); this.load(); },
      error: e => { this.busy.set(false); this.toast.error(errorMessage(e)); } });
  }

  async remove(a: any) {
    if (!(await this.confirm.ask(`Delete “${a.title}”?`))) return;
    this.api.delete(`/assignments/${a.id}`).subscribe({ next: r => { this.toast.ok(r.message); this.load(); }, error: e => this.toast.error(errorMessage(e)) });
  }

  open(url: string) { downloadFile(this.api, url); }
}
