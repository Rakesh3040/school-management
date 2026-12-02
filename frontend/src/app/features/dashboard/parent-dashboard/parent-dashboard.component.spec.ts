import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardData } from '../dashboard.types';
import { ParentDashboardComponent } from './parent-dashboard.component';

describe('ParentDashboardComponent', () => {
  let fixture: ComponentFixture<ParentDashboardComponent>;
  const dashboard = {
    studentProfile: null, attendancePercent: 92, pendingAssignments: [], upcomingExams: [],
    pendingFees: 2500, todaysTimetable: [], recentMarks: [], upcomingEvents: [],
  } as DashboardData;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentDashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(ParentDashboardComponent);
  });

  it('creates and renders parent statistics', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Attendance this month');
  });

  it('renders empty list states', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No classes today.');
  });
});
