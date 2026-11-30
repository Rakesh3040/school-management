import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { BadgeComponent } from '../../shared/badge.component';
import { PagerComponent } from '../../shared/pager.component';
import { ProfilePhotoComponent } from '../../shared/profile-photo.component';

@Component({
  selector: 'app-teacher-detail',
  imports: [DatePipe, RouterLink, BadgeComponent, PagerComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      @if (loading()) { <p class="empty card" role="status">Loading teacher profile…</p> }
      @else if (error()) { <section class="card error-state" role="alert"><p>{{ error() }}</p><a class="btn" routerLink="/teachers">Back to teachers</a></section> }
      @else if (teacher(); as t) {
        <header class="page-head">
          <div class="teacher-title">
            <app-profile-photo resourcePath="/teachers" [recordId]="t.id" [hasPhoto]="t.hasPhoto" [name]="t.name" [diameter]="72" />
            <div><h1>{{ t.name }}</h1><p class="muted">{{ t.designation ?? 'Teacher' }} · {{ t.department ?? 'School staff' }} · <app-badge [value]="t.status" /></p></div>
          </div>
          <a class="btn" routerLink="/teachers">Back to teachers</a>
        </header>

        <div class="grid main-side">
          <section class="card">
            <div class="card-title"><h2>Profile</h2></div>
            <dl class="profile-fields">
              <dt>Employee code</dt><dd>{{ t.employeeCode }}</dd>
              <dt>Email</dt><dd>{{ t.email ?? '—' }}</dd>
              <dt>Phone</dt><dd>{{ t.phone ?? '—' }}</dd>
              <dt>Qualification</dt><dd>{{ t.qualification ?? '—' }}</dd>
              <dt>Joining date</dt><dd>{{ t.joiningDate ? (t.joiningDate | date: 'd MMM y') : '—' }}</dd>
              <dt>Department</dt><dd>{{ t.department ?? '—' }}</dd>
              <dt>Designation</dt><dd>{{ t.designation ?? '—' }}</dd>
            </dl>
          </section>

          <section class="card">
            <div class="card-title"><h2>Teaching assignments</h2></div>
            <div class="table-wrap">
              <table class="table"><thead><tr><th>Class</th><th>Section</th><th>Subject</th></tr></thead>
                <tbody>
                  @for (a of assignments(); track a.id) { <tr><td>{{ a.className }}</td><td>{{ a.sectionName }}</td><td>{{ a.subjectName }}</td></tr> }
                  @empty { <tr><td colspan="3" class="empty">{{ assignmentsError() ?? 'No teaching assignments found.' }}</td></tr> }
                </tbody>
              </table>
            </div>
            @if (total()) {
              <app-pager [page]="page()" [size]="size()" [total]="total()" [totalPages]="totalPages()"
                (pageChange)="setPage($event)" (sizeChange)="setSize($event)" />
            }
          </section>
        </div>
      }
    </div>`,
  styles: [`
    .teacher-title { display: flex; align-items: center; gap: 16px; }
    .teacher-title p { margin-top: 5px; }
    .profile-fields { display: grid; grid-template-columns: minmax(120px, .7fr) 1.3fr; gap: 10px 16px; margin: 0; }
    .profile-fields dt { color: var(--text-2); }
    .profile-fields dd { margin: 0; overflow-wrap: anywhere; }
    .error-state { display: flex; align-items: center; justify-content: space-between; gap: 16px; color: var(--danger); }
    @media (max-width: 520px) { .teacher-title { align-items: flex-start; } .error-state { align-items: flex-start; flex-direction: column; } }
  `],
})
export class TeacherDetailComponent implements OnInit {
  id = input.required<string>();
  private api = inject(ApiService);
  readonly teacher = signal<any | null>(null);
  readonly assignments = signal<any[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly assignmentsError = signal<string | null>(null);
  readonly page = signal(0);
  readonly size = signal(10);
  readonly total = signal(0);
  readonly totalPages = signal(0);

  ngOnInit() {
    const teacherId = Number(this.id());
    this.api.get<any>(`/teachers/${teacherId}`).subscribe({
      next: profile => { this.teacher.set(profile); this.loading.set(false); },
      error: e => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
    this.loadAssignments(teacherId);
  }

  setPage(page: number) { this.page.set(page); this.loadAssignments(Number(this.id())); }
  setSize(size: number) { this.size.set(size); this.page.set(0); this.loadAssignments(Number(this.id())); }

  private loadAssignments(teacherId: number) {
    this.api.page<any>('/teacher-subjects/page', { teacherId, page: this.page(), size: this.size() }).subscribe({
      next: result => {
        this.assignments.set(result.content); this.total.set(result.totalElements); this.totalPages.set(result.totalPages);
      },
      error: e => this.assignmentsError.set(errorMessage(e)),
    });
  }
}
