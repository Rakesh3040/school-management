import { Role } from './models';

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles: Role[];
  section: string;
  bottom?: boolean;
}

export const NAV: NavItem[] = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'home',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Overview',
    bottom: true,
  },
  {
    label: 'Students',
    path: '/students',
    icon: 'users',
    roles: ['ADMIN', 'TEACHER'],
    section: 'People',
  },
  { label: 'Teachers', path: '/teachers', icon: 'briefcase', roles: ['ADMIN'], section: 'People' },
  { label: 'Parents', path: '/parents', icon: 'heart', roles: ['ADMIN'], section: 'People' },
  { label: 'Classes', path: '/classes', icon: 'layers', roles: ['ADMIN'], section: 'Academics' },
  { label: 'Sections', path: '/sections', icon: 'grid', roles: ['ADMIN'], section: 'Academics' },
  { label: 'Subjects', path: '/subjects', icon: 'book', roles: ['ADMIN'], section: 'Academics' },
  {
    label: 'Academic years',
    path: '/academic-years',
    icon: 'calendar',
    roles: ['ADMIN'],
    section: 'Academics',
  },
  {
    label: 'Teacher assignments',
    path: '/teacher-assignments',
    icon: 'link',
    roles: ['ADMIN'],
    section: 'Academics',
  },
  {
    label: 'Timetable',
    path: '/timetable',
    icon: 'clock',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Academics',
  },
  {
    label: 'Attendance',
    path: '/attendance',
    icon: 'check',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Attendance & Leave',
    bottom: true,
  },
  {
    label: 'Teacher attendance',
    path: '/teacher-attendance',
    icon: 'clock',
    roles: ['ADMIN', 'TEACHER'],
    section: 'Attendance & Leave',
  },
  {
    label: 'Assignments',
    path: '/assignments',
    icon: 'clipboard',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Academics',
    bottom: true,
  },
  {
    label: 'Exams',
    path: '/exams',
    icon: 'edit',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Academics',
  },
  {
    label: 'Results',
    path: '/results',
    icon: 'award',
    roles: ['STUDENT', 'PARENT'],
    section: 'Academics',
  },
  {
    label: 'Fees',
    path: '/fees',
    icon: 'wallet',
    roles: ['ADMIN', 'STUDENT', 'PARENT'],
    section: 'Finance',
  },
  {
    label: 'Leave',
    path: '/leave',
    icon: 'sun',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Attendance & Leave',
  },
  {
    label: 'Announcements',
    path: '/announcements',
    icon: 'megaphone',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Communication',
  },
  {
    label: 'Events',
    path: '/events',
    icon: 'flag',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Communication',
  },
  {
    label: 'Notifications',
    path: '/notifications',
    icon: 'bell',
    roles: ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'],
    section: 'Communication',
    bottom: true,
  },
  {
    label: 'Reports',
    path: '/reports',
    icon: 'chart',
    roles: ['ADMIN'],
    section: 'Administration',
  },
  { label: 'Grading rules', path: '/grades', icon: 'star', roles: ['ADMIN'], section: 'Academics' },
  {
    label: 'School profile',
    path: '/school',
    icon: 'settings',
    roles: ['ADMIN'],
    section: 'Administration',
  },
  {
    label: 'Audit log',
    path: '/audit-logs',
    icon: 'shield',
    roles: ['ADMIN'],
    section: 'Administration',
  },
];
