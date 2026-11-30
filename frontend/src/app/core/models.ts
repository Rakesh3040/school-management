export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';

export interface UserInfo { id: number; name: string; username: string; role: Role; profileId: number | null; }
export interface LoginResponse { accessToken: string; refreshToken: string; expiresIn: number; user: UserInfo; }
export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number; }
export interface ApiEnvelope<T = unknown> { success: boolean; message: string; data?: T; errors?: { field: string; message: string }[]; }
export interface Option { id: number; label: string; parentId?: number | null; }
export interface Child { studentId: number; name: string; className: string | null; section: string | null; }

export interface TimetableEntry {
  id: number; classId: number; className: string; sectionId: number; sectionName: string; subjectId: number; subjectName: string;
  teacherId: number; teacherName: string; dayOfWeek: string; startTime: string; endTime: string; roomNumber: string | null;
}
export interface ScheduleResponse {
  id: number; examId: number; examName: string; classId: number; className: string; subjectId: number; subjectName: string;
  examDate: string; startTime: string | null; endTime: string | null; maxMarks: number; passMarks: number;
}
export interface AnnouncementItem { id: number; title: string; description: string | null; targetAudience: string; startDate: string; }
