import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/icon.component';
import { ProfilePhotoComponent } from '../../../shared/profile-photo.component';
import { hm } from '../../../shared/format';
import { DashboardData, TeacherDashboardProfile, TeacherDashboardScope } from '../dashboard.types';

@Component({
  selector: 'app-teacher-dashboard',
  imports: [DatePipe, RouterLink, IconComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './teacher-dashboard.component.html',
  styleUrl: './teacher-dashboard.component.css',
})
export class TeacherDashboardComponent {
  readonly dashboard = input.required<DashboardData>();
  readonly profile = input<TeacherDashboardProfile | null>(null);
  readonly scope = input<TeacherDashboardScope['classSections']>([]);
  readonly subjects = input<TeacherDashboardScope['subjects']>([]);
  readonly studentCount = input<number | null>(null);
  readonly activity = input<{ id: number; title: string; message: string; createdAt: string }[]>([]);
  readonly scopeError = input<string | null>(null);
  readonly activityError = input<string | null>(null);

  readonly hm = hm;
  readonly pageSize = 5;
  readonly timetablePage = signal(0);
  readonly examPage = signal(0);
  readonly classPage = signal(0);
  readonly activityPage = signal(0);

  readonly timetableItems = computed(() => this.pageItems(this.dashboard().todaysTimetable, this.timetablePage()));
  readonly timetablePageCount = computed(() => this.pageCount(this.dashboard().todaysTimetable.length));
  readonly examItems = computed(() => this.pageItems(this.dashboard().upcomingExams, this.examPage()));
  readonly examPageCount = computed(() => this.pageCount(this.dashboard().upcomingExams.length));
  readonly classItems = computed(() => this.pageItems(this.scope(), this.classPage()));
  readonly classPageCount = computed(() => this.pageCount(this.scope().length));
  readonly activityItems = computed(() => this.pageItems(this.activity(), this.activityPage()));
  readonly activityPageCount = computed(() => this.pageCount(this.activity().length));

  changeTimetablePage(delta: number) {
    this.timetablePage.update(page => Math.max(0, Math.min(this.timetablePageCount() - 1, page + delta)));
  }

  changeExamPage(delta: number) {
    this.examPage.update(page => Math.max(0, Math.min(this.examPageCount() - 1, page + delta)));
  }

  changeClassPage(delta: number) {
    this.classPage.update(page => Math.max(0, Math.min(this.classPageCount() - 1, page + delta)));
  }

  changeActivityPage(delta: number) {
    this.activityPage.update(page => Math.max(0, Math.min(this.activityPageCount() - 1, page + delta)));
  }

  subjectsFor(classId: number, sectionId: number): string {
    return this.subjects()
      .filter(subject => subject.classId === classId && subject.sectionId === sectionId)
      .map(subject => subject.subjectName)
      .join(', ') || 'No subjects listed';
  }

  private pageItems<T>(items: T[], page: number): T[] {
    const start = page * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private pageCount(total: number): number {
    return Math.ceil(total / this.pageSize);
  }
}
