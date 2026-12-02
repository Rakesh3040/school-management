import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardData } from '../dashboard.types';
import { TeacherDashboardComponent } from './teacher-dashboard.component';

describe('TeacherDashboardComponent', () => {
  let fixture: ComponentFixture<TeacherDashboardComponent>;
  const dashboard = {
    todaysClasses: 4, attendancePending: 2, assignmentsToGrade: 3, pendingLeaves: 1,
    todaysTimetable: [], upcomingExams: [],
  } as DashboardData;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeacherDashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(TeacherDashboardComponent);
  });

  it('creates and renders teacher statistics', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.componentRef.setInput('scope', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Today's classes");
  });

  it('renders empty timetable and activity states', () => {
    fixture.componentRef.setInput('dashboard', dashboard);
    fixture.componentRef.setInput('activity', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No classes today.');
  });
});
