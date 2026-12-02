import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BadgeComponent } from '../../../shared/badge.component';
import { IconComponent } from '../../../shared/icon.component';
import { ProfilePhotoComponent } from '../../../shared/profile-photo.component';
import { hm, inr } from '../../../shared/format';
import { DashboardData } from '../dashboard.types';

@Component({
  selector: 'app-student-dashboard',
  imports: [DatePipe, RouterLink, BadgeComponent, IconComponent, ProfilePhotoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './student-dashboard.component.html',
  styleUrl: './student-dashboard.component.css',
})
export class StudentDashboardComponent {
  readonly dashboard = input.required<DashboardData>();
  readonly hm = hm;
  readonly inr = inr;
  readonly pageSize = 5;
  readonly timetablePage = signal(0);
  readonly assignmentPage = signal(0);
  readonly marksPage = signal(0);
  readonly eventPage = signal(0);

  readonly timetableItems = computed(() => this.pageItems(this.dashboard().todaysTimetable, this.timetablePage()));
  readonly timetablePageCount = computed(() => this.pageCount(this.dashboard().todaysTimetable.length));
  readonly assignmentItems = computed(() => this.pageItems(this.dashboard().pendingAssignments, this.assignmentPage()));
  readonly assignmentPageCount = computed(() => this.pageCount(this.dashboard().pendingAssignments.length));
  readonly marksItems = computed(() => this.pageItems(this.dashboard().recentMarks, this.marksPage()));
  readonly marksPageCount = computed(() => this.pageCount(this.dashboard().recentMarks.length));
  readonly eventItems = computed(() => this.pageItems(this.dashboard().upcomingEvents, this.eventPage()));
  readonly eventPageCount = computed(() => this.pageCount(this.dashboard().upcomingEvents.length));

  changeTimetablePage(delta: number) { this.timetablePage.update(page => Math.max(0, Math.min(this.timetablePageCount() - 1, page + delta))); }
  changeAssignmentPage(delta: number) { this.assignmentPage.update(page => Math.max(0, Math.min(this.assignmentPageCount() - 1, page + delta))); }
  changeMarksPage(delta: number) { this.marksPage.update(page => Math.max(0, Math.min(this.marksPageCount() - 1, page + delta))); }
  changeEventPage(delta: number) { this.eventPage.update(page => Math.max(0, Math.min(this.eventPageCount() - 1, page + delta))); }

  private pageItems<T>(items: T[], page: number): T[] {
    const start = page * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private pageCount(total: number): number { return Math.ceil(total / this.pageSize); }
}
