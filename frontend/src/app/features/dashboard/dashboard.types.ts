export interface DashboardProfile {
  id: number;
  name: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  hasPhoto: boolean;
}

export interface DashboardTimetableItem {
  id: number;
  startTime: string;
  subjectName: string;
  className: string;
  sectionName: string;
  roomNumber: string | null;
  teacherName: string;
}

export interface DashboardAssignment {
  id: number;
  title: string;
  subject: string;
  dueDate: string;
}

export interface DashboardExam {
  id: number;
  subjectName: string;
  examName: string;
  className: string;
  sectionName: string | null;
  examDate: string;
}

export interface DashboardMark {
  id: number;
  subjectName: string;
  examName: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
}

export interface DashboardEvent {
  id: number;
  title: string;
  location: string;
  eventDate: string;
}

export interface DashboardAnnouncement {
  id: number;
  title: string;
  description: string | null;
  startDate: string;
}

export interface DashboardActivity {
  id: number;
  action: string;
  entityType: string;
  entityId: number;
  userId: number;
  createdAt: string;
}

export interface DashboardStudentAdmission {
  id: number;
  name: string;
  admissionNumber: string;
  className: string | null;
  admissionDate: string | null;
}

export interface DashboardData {
  academicYear: string | null;
  studentName: string | null;
  studentProfile: DashboardProfile | null;
  totalStudents: number;
  totalTeachers: number;
  totalParents: number;
  totalClasses: number;
  attendanceTodayPercent: number | null;
  attendancePercent: number | null;
  feeCollection: { billed: number; pending: number };
  pendingFees: number;
  pendingLeaves: number;
  assignmentCompletion: { submitted: number } | null;
  todaysClasses: number;
  attendancePending: number;
  assignmentsToGrade: number;
  pendingAssignments: DashboardAssignment[];
  todaysTimetable: DashboardTimetableItem[];
  upcomingExams: DashboardExam[];
  recentMarks: DashboardMark[];
  upcomingEvents: DashboardEvent[];
  recentAnnouncements: DashboardAnnouncement[];
  attendanceTrend: { date: string; percent: number }[];
  studentDistribution: { name: string; students: number }[];
}

export interface TeacherDashboardProfile {
  id: number;
  name: string;
  designation: string | null;
  department: string | null;
  employeeCode: string | null;
  email: string | null;
  hasPhoto: boolean;
}

export interface TeacherDashboardScope {
  classSections: {
    classId: number;
    className: string;
    sectionId: number;
    sectionName: string;
  }[];
  subjects: {
    classId: number;
    sectionId: number;
    subjectName: string;
  }[];
}
