import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { DashboardData } from '../dashboard.types';

describe('AdminDashboardComponent', () => {
  let fixture: ComponentFixture<AdminDashboardComponent>;
  const dashboard = {
    attendanceTrend: [], studentDistribution: [], recentAnnouncements: [], upcomingExams: [],
    totalStudents: 12, totalTeachers: 3, totalParents: 10, totalClasses: 4,
    attendanceTodayPercent: 88, feeCollection: { billed: 50000, pending: 12000 },
    pendingLeaves: 2, assignmentCompletion: { submitted: 7 },
  } as DashboardData;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminDashboardComponent);
  });

  it('creates and renders dashboard statistics', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Total students');
  });

  it('emits bounded pagination changes', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.componentRef.setInput('admissionsPage', 0);
    fixture.componentRef.setInput('admissionsTotalPages', 2);
    fixture.detectChanges();
    let emitted: number | undefined;
    fixture.componentInstance.admissionsPageChange.subscribe(value => emitted = value);
    fixture.componentInstance.changeAdmissionPage(1);
    expect(emitted).toBe(1);
  });
});
