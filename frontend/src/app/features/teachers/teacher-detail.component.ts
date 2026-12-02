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
  templateUrl: './teacher-detail.component.html',
  styleUrl: './teacher-detail.component.css'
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
