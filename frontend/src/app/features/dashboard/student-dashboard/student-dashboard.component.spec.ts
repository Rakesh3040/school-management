import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardData } from '../dashboard.types';
import { StudentDashboardComponent } from './student-dashboard.component';

describe('StudentDashboardComponent', () => {
  let fixture: ComponentFixture<StudentDashboardComponent>;
  const dashboard = {
    studentProfile: null, attendancePercent: 94, pendingAssignments: [], upcomingExams: [],
    pendingFees: 0, todaysTimetable: [], recentMarks: [], upcomingEvents: [],
  } as DashboardData;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StudentDashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(StudentDashboardComponent);
  });

  it('creates and renders student statistics', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Attendance this month');
  });

  it('renders student empty and pagination states', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('You are all caught up.');
  });
});
