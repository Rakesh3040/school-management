import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ChildrenService } from '../../core/children.service';
import { DashboardComponent } from './dashboard.component';
import { DashboardData } from './dashboard.types';

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;

  const dashboard: DashboardData = {
    academicYear: '2025-26',
    studentName: null,
    studentProfile: null,
    totalStudents: 10,
    totalTeachers: 2,
    totalParents: 8,
    totalClasses: 3,
    attendanceTodayPercent: 90,
    attendancePercent: 95,
    feeCollection: { billed: 100000, pending: 10000 },
    pendingFees: 10000,
    pendingLeaves: 1,
    assignmentCompletion: { submitted: 5 },
    todaysClasses: 2,
    attendancePending: 1,
    assignmentsToGrade: 3,
    pendingAssignments: [],
    todaysTimetable: [],
    upcomingExams: [],
    recentMarks: [],
    upcomingEvents: [],
    recentAnnouncements: [],
    attendanceTrend: [],
    studentDistribution: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { get: () => ({ subscribe: () => undefined }), page: () => ({ subscribe: () => undefined }) } },
        { provide: AuthService, useValue: { role: signal('ADMIN'), user: signal({ name: 'Admin User' }), has: () => true } },
        { provide: ChildrenService, useValue: { selectedId: signal(null), studentParam: signal(undefined) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DashboardComponent);
  });

  it('creates and renders the admin dashboard', () => {
    fixture.componentInstance.d.set(dashboard);
    fixture.componentInstance.loading.set(false);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-admin-dashboard')).toBeTruthy();
  });

  it('renders the loading state', () => {
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading your dashboard');
  });

  it('renders the error state and reload action', () => {
    fixture.componentInstance.loading.set(false);
    fixture.componentInstance.loadError.set('Unable to load');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load');
  });
});
