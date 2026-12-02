import { DecimalPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BarChartComponent, LineChartComponent } from '../../../shared/charts.component';
import { IconComponent } from '../../../shared/icon.component';
import { dayLabel, inr } from '../../../shared/format';
import { DashboardActivity, DashboardData, DashboardStudentAdmission } from '../dashboard.types';

interface TeacherAttendanceSummary {
  present: number;
  late: number;
  absent: number;
  missingOut: number;
  pendingCorrections: number;
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, BarChartComponent, LineChartComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css',
})
export class AdminDashboardComponent {
  readonly dashboard = input.required<DashboardData>();
  readonly teacherAttendance = input<TeacherAttendanceSummary | null>(null);
  readonly teacherAttendanceError = input<string | null>(null);
  readonly recentAdmissions = input<DashboardStudentAdmission[]>([]);
  readonly recentActivities = input<DashboardActivity[]>([]);
  readonly admissionsError = input<string | null>(null);
  readonly activityError = input<string | null>(null);
  readonly admissionsPage = input(0);
  readonly admissionsTotalPages = input(0);
  readonly activityPage = input(0);
  readonly activityTotalPages = input(0);
  readonly admissionsPageChange = output<number>();
  readonly activityPageChange = output<number>();

  readonly inr = inr;
  readonly pageSize = 5;
  readonly announcementPage = signal(0);
  readonly examPage = signal(0);

  readonly trend = computed(() => (this.dashboard().attendanceTrend ?? []).map(p => ({
    label: dayLabel(new Date(p.date + 'T00:00').toLocaleDateString('en', { weekday: 'long' }).toUpperCase()).slice(0, 3),
    value: p.percent,
  })));
  readonly distribution = computed(() => (this.dashboard().studentDistribution ?? []).map(p => ({
    label: p.name,
    value: Number(p.students),
  })));
  readonly announcementItems = computed(() => this.pageItems(this.dashboard().recentAnnouncements, this.announcementPage()));
  readonly announcementPageCount = computed(() => this.pageCount(this.dashboard().recentAnnouncements.length));
  readonly examItems = computed(() => this.pageItems(this.dashboard().upcomingExams, this.examPage()));
  readonly examPageCount = computed(() => this.pageCount(this.dashboard().upcomingExams.length));

  changeAnnouncementPage(delta: number) {
    this.announcementPage.update(page => Math.max(0, Math.min(this.announcementPageCount() - 1, page + delta)));
  }

  changeExamPage(delta: number) {
    this.examPage.update(page => Math.max(0, Math.min(this.examPageCount() - 1, page + delta)));
  }

  changeAdmissionPage(delta: number) {
    const page = Math.max(0, Math.min(this.admissionsTotalPages() - 1, this.admissionsPage() + delta));
    this.admissionsPageChange.emit(page);
  }

  changeActivityPage(delta: number) {
    const page = Math.max(0, Math.min(this.activityTotalPages() - 1, this.activityPage() + delta));
    this.activityPageChange.emit(page);
  }

  private pageItems<T>(items: T[], page: number): T[] {
    const start = page * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  private pageCount(total: number): number {
    return Math.ceil(total / this.pageSize);
  }
}
