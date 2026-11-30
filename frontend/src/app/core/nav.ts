import { Role } from './models';

export interface NavItem { label: string; path: string; icon: string; roles: Role[]; bottom?: boolean; }

export const NAV: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: 'home', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'], bottom: true },
  { label: 'Students', path: '/students', icon: 'users', roles: ['ADMIN', 'TEACHER'] },
  { label: 'Teachers', path: '/teachers', icon: 'briefcase', roles: ['ADMIN'] },
  { label: 'Parents', path: '/parents', icon: 'heart', roles: ['ADMIN'] },
  { label: 'Classes', path: '/classes', icon: 'layers', roles: ['ADMIN'] },
  { label: 'Sections', path: '/sections', icon: 'grid', roles: ['ADMIN'] },
  { label: 'Subjects', path: '/subjects', icon: 'book', roles: ['ADMIN'] },
  { label: 'Academic years', path: '/academic-years', icon: 'calendar', roles: ['ADMIN'] },
  { label: 'Teacher assignments', path: '/teacher-assignments', icon: 'link', roles: ['ADMIN'] },
  { label: 'Timetable', path: '/timetable', icon: 'clock', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { label: 'Attendance', path: '/attendance', icon: 'check', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'], bottom: true },
  { label: 'Assignments', path: '/assignments', icon: 'clipboard', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'], bottom: true },
  { label: 'Exams', path: '/exams', icon: 'edit', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { label: 'Results', path: '/results', icon: 'award', roles: ['STUDENT', 'PARENT'] },
  { label: 'Fees', path: '/fees', icon: 'wallet', roles: ['ADMIN', 'STUDENT', 'PARENT'] },
  { label: 'Leave', path: '/leave', icon: 'sun', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { label: 'Announcements', path: '/announcements', icon: 'megaphone', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { label: 'Events', path: '/events', icon: 'flag', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'] },
  { label: 'Notifications', path: '/notifications', icon: 'bell', roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'], bottom: true },
  { label: 'Reports', path: '/reports', icon: 'chart', roles: ['ADMIN'] },
  { label: 'Grading rules', path: '/grades', icon: 'star', roles: ['ADMIN'] },
  { label: 'School profile', path: '/school', icon: 'settings', roles: ['ADMIN'] },
  { label: 'Audit log', path: '/audit-logs', icon: 'shield', roles: ['ADMIN'] },
];
