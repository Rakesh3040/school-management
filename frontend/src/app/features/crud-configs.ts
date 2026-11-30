import { CrudConfig } from '../shared/crud.types';

const STATUS = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }];
const STUDENT_STATUS = [...STATUS, { value: 'GRADUATED', label: 'Graduated' }, { value: 'TRANSFERRED', label: 'Transferred' }];
const AUDIENCE = [
  { value: 'ALL', label: 'Everyone' }, { value: 'STUDENTS', label: 'Students' }, { value: 'TEACHERS', label: 'Teachers' },
  { value: 'PARENTS', label: 'Parents' }, { value: 'CLASS', label: 'A class' }, { value: 'SECTION', label: 'A section' },
];
const PHONE = '^[0-9+\\- ]{7,15}$';

export const STUDENTS: CrudConfig = {
  title: 'Students', subtitle: 'Search, filter and manage student records.', entity: 'Student', endpoint: '/students',
  search: 'Search by name, admission number or phone', defaultSort: 'name,asc',
  columns: [
    { key: 'name', label: 'Name', sort: 'name' },
    { key: 'admissionNumber', label: 'Admission no.', sort: 'admissionNumber' },
    { key: 'class', label: 'Class', get: r => (r.className ? `${r.className}${r.section ? ' – ' + r.section : ''}` : '—') },
    { key: 'rollNumber', label: 'Roll', sort: 'rollNumber' },
    { key: 'phone', label: 'Phone' },
    { key: 'status', label: 'Status', type: 'badge', sort: 'status' },
  ],
  filters: [
    { key: 'classId', label: 'All classes', lookup: 'classes' },
    { key: 'sectionId', label: 'All sections', lookup: 'sections', dependsOn: 'classId' },
    { key: 'status', label: 'Any status', options: STUDENT_STATUS },
  ],
  fields: [
    { key: 'admissionNumber', label: 'Admission number', required: true },
    { key: 'firstName', label: 'First name', required: true },
    { key: 'lastName', label: 'Last name', required: true },
    { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    { key: 'gender', label: 'Gender', type: 'select', options: [{ value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }, { value: 'OTHER', label: 'Other' }] },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'phone', label: 'Phone', pattern: PHONE },
    { key: 'admissionDate', label: 'Admission date', type: 'date' },
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes' },
    { key: 'sectionId', label: 'Section', type: 'select', lookup: 'sections', dependsOn: 'classId' },
    { key: 'rollNumber', label: 'Roll number', type: 'number', min: 1 },
    { key: 'status', label: 'Status', type: 'select', options: STUDENT_STATUS, default: 'ACTIVE' },
    { key: 'address', label: 'Address', full: true },
    { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'postalCode', label: 'Postal code' },
    { key: 'photo', label: 'Profile photo', type: 'photo', full: true },
  ],
  create: ['ADMIN'], edit: ['ADMIN', 'TEACHER'], remove: ['ADMIN'], detailOnEdit: true,
  rowLink: r => ['/students', r.id],
  headerLinks: [{ label: 'Bulk import', to: '/students/import', roles: ['ADMIN'] }],
  emptyText: 'No students match these filters.',
};

export const TEACHERS: CrudConfig = {
  title: 'Teachers', entity: 'Teacher', endpoint: '/teachers', search: 'Search by name, employee code or phone', defaultSort: 'name,asc',
  columns: [
    { key: 'name', label: 'Name', sort: 'name' }, { key: 'employeeCode', label: 'Code', sort: 'code' },
    { key: 'department', label: 'Department', sort: 'department' }, { key: 'phone', label: 'Phone' },
    { key: 'status', label: 'Status', type: 'badge', sort: 'status' },
  ],
  filters: [{ key: 'status', label: 'Any status', options: STATUS }],
  fields: [
    { key: 'employeeCode', label: 'Employee code', required: true }, { key: 'firstName', label: 'First name', required: true },
    { key: 'lastName', label: 'Last name', required: true }, { key: 'email', label: 'Email', type: 'email' },
    { key: 'phone', label: 'Phone', pattern: PHONE }, { key: 'qualification', label: 'Qualification' },
    { key: 'joiningDate', label: 'Joining date', type: 'date' }, { key: 'department', label: 'Department' },
    { key: 'designation', label: 'Designation' }, { key: 'status', label: 'Status', type: 'select', options: STATUS, default: 'ACTIVE' },
    { key: 'photo', label: 'Profile photo', type: 'photo', full: true },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
  rowLink: r => ['/teachers', r.id],
};

export const PARENTS: CrudConfig = {
  title: 'Parents', subtitle: 'Link parents to children from the student’s page.', entity: 'Parent', endpoint: '/parents',
  search: 'Search by name, code or phone', defaultSort: 'name,asc',
  columns: [
    { key: 'name', label: 'Name', sort: 'name' }, { key: 'parentCode', label: 'Code', sort: 'code' },
    { key: 'phone', label: 'Phone' }, { key: 'email', label: 'Email' }, { key: 'status', label: 'Status', type: 'badge', sort: 'status' },
  ],
  filters: [{ key: 'status', label: 'Any status', options: STATUS }],
  fields: [
    { key: 'parentCode', label: 'Parent code', required: true }, { key: 'firstName', label: 'First name', required: true },
    { key: 'lastName', label: 'Last name', required: true }, { key: 'email', label: 'Email', type: 'email' },
    { key: 'phone', label: 'Phone', pattern: PHONE }, { key: 'occupation', label: 'Occupation' },
    { key: 'address', label: 'Address', full: true }, { key: 'status', label: 'Status', type: 'select', options: STATUS, default: 'ACTIVE' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
};

export const CLASSES: CrudConfig = {
  title: 'Classes', entity: 'Class', endpoint: '/classes', search: 'Search classes', defaultSort: 'displayOrder,asc',
  columns: [
    { key: 'name', label: 'Class', sort: 'name' }, { key: 'academicYearId', label: 'Academic year', lookup: 'years' },
    { key: 'displayOrder', label: 'Order', sort: 'displayOrder' },
  ],
  fields: [
    { key: 'academicYearId', label: 'Academic year', type: 'select', lookup: 'years', required: true },
    { key: 'name', label: 'Class name', required: true }, { key: 'displayOrder', label: 'Display order', type: 'number', default: 0 },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
};

export const SECTIONS: CrudConfig = {
  title: 'Sections', subtitle: 'The class teacher is the first contact for a section’s attendance and leave.', entity: 'Section', endpoint: '/sections',
  defaultSort: 'classId,asc', search: 'Search sections',
  columns: [
    { key: 'classId', label: 'Class', lookup: 'classes', sort: 'classId' }, { key: 'name', label: 'Section', sort: 'name' },
    { key: 'classTeacherId', label: 'Class teacher', lookup: 'teachers', emptyLabel: 'Not assigned' },
  ],
  filters: [{ key: 'classId', label: 'All classes', lookup: 'classes' }],
  fields: [
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes', required: true }, { key: 'name', label: 'Section name', required: true },
    { key: 'classTeacherId', label: 'Class teacher', type: 'select', lookup: 'teachers' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
};

export const SUBJECTS: CrudConfig = {
  title: 'Subjects', entity: 'Subject', endpoint: '/subjects', search: 'Search by name or code', defaultSort: 'name,asc',
  columns: [
    { key: 'subjectName', label: 'Subject', sort: 'name' }, { key: 'subjectCode', label: 'Code', sort: 'code' },
    { key: 'classId', label: 'Class', lookup: 'classes', emptyLabel: 'All classes' }, { key: 'status', label: 'Status', type: 'badge', sort: 'status' },
  ],
  filters: [{ key: 'classId', label: 'All classes', lookup: 'classes' }],
  fields: [
    { key: 'subjectCode', label: 'Subject code', required: true }, { key: 'subjectName', label: 'Subject name', required: true },
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes', help: 'Leave empty if taught in every class.' },
    { key: 'status', label: 'Status', type: 'select', options: STATUS, default: 'ACTIVE' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
};

export const YEARS: CrudConfig = {
  title: 'Academic years', entity: 'Academic year', endpoint: '/academic-years', listEndpoint: '/academic-years/page',
  columns: [
    { key: 'name', label: 'Year' }, { key: 'startDate', label: 'Starts', type: 'date' }, { key: 'endDate', label: 'Ends', type: 'date' },
    { key: 'currentYear', label: 'Current', get: r => (r.currentYear ? 'Current' : ''), type: 'badge' },
  ],
  fields: [
    { key: 'name', label: 'Name', required: true, help: 'For example 2026-2027' }, { key: 'startDate', label: 'Start date', type: 'date', required: true },
    { key: 'endDate', label: 'End date', type: 'date', required: true }, { key: 'currentYear', label: 'This is the current year', type: 'checkbox' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
};

export const TEACHER_ASSIGNMENTS: CrudConfig = {
  title: 'Teacher assignments', subtitle: 'Which teacher teaches which subject in which class and section. Teachers only see what is assigned here.',
  entity: 'Assignment', endpoint: '/teacher-subjects', listEndpoint: '/teacher-subjects/page',
  columns: [
    { key: 'teacherName', label: 'Teacher' }, { key: 'subjectName', label: 'Subject' },
    { key: 'className', label: 'Class' }, { key: 'sectionName', label: 'Section' },
  ],
  fields: [
    { key: 'teacherId', label: 'Teacher', type: 'select', lookup: 'teachers', required: true },
    { key: 'subjectId', label: 'Subject', type: 'select', lookup: 'subjects', required: true },
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes', required: true },
    { key: 'sectionId', label: 'Section', type: 'select', lookup: 'sections', dependsOn: 'classId', required: true },
  ],
  create: ['ADMIN'], remove: ['ADMIN'],
};

export const EXAMS: CrudConfig = {
  title: 'Exams', subtitle: 'Open an exam to see its schedule and enter marks.', entity: 'Exam', endpoint: '/exams',
  search: 'Search exams', defaultSort: 'startDate,desc',
  columns: [
    { key: 'name', label: 'Exam', sort: 'name' }, { key: 'startDate', label: 'Starts', type: 'date', sort: 'startDate' },
    { key: 'endDate', label: 'Ends', type: 'date' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'name', label: 'Exam name', required: true }, { key: 'academicYearId', label: 'Academic year', type: 'select', lookup: 'years', required: true },
    { key: 'startDate', label: 'Start date', type: 'date', required: true }, { key: 'endDate', label: 'End date', type: 'date', required: true },
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'DRAFT', label: 'Draft' }, { value: 'PUBLISHED', label: 'Published' }], default: 'DRAFT' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'], rowLink: r => ['/exams', r.id],
};

export const FEE_STRUCTURES: CrudConfig = {
  title: 'Fee structures', subtitle: 'Define the fee for a class, then generate invoices for its students.', entity: 'Fee structure', endpoint: '/fees/structures',
  defaultSort: 'name,asc',
  columns: [
    { key: 'name', label: 'Fee', sort: 'name' }, { key: 'classId', label: 'Class', lookup: 'classes' },
    { key: 'amount', label: 'Amount (₹)', type: 'money', sort: 'amount' }, { key: 'dueDate', label: 'Due', type: 'date', sort: 'dueDate' },
  ],
  filters: [{ key: 'classId', label: 'All classes', lookup: 'classes' }],
  fields: [
    { key: 'academicYearId', label: 'Academic year', type: 'select', lookup: 'years', required: true },
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes', required: true },
    { key: 'name', label: 'Fee name', required: true }, { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 1 },
    { key: 'dueDate', label: 'Due date', type: 'date' },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'],
  rowActions: [{
    label: 'Generate invoices',
    run: (row, ctx) => ctx.api.post<{ created: number }>(`/fees/structures/${row.id}/generate-invoices`).subscribe({
      next: r => ctx.toast.ok(r.message), error: e => ctx.toast.error(e?.error?.message ?? 'Could not generate invoices'),
    }),
  }],
  headerLinks: [{ label: 'Invoices', to: '/fees' }],
};

export const ANNOUNCEMENTS: CrudConfig = {
  title: 'Announcements', entity: 'Announcement', endpoint: '/announcements', defaultSort: 'createdAt,desc',
  columns: [
    { key: 'title', label: 'Title', sort: 'title' }, { key: 'targetAudience', label: 'For' },
    { key: 'startDate', label: 'From', type: 'date', sort: 'startDate' }, { key: 'endDate', label: 'Until', type: 'date' },
    { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'description', label: 'Message', type: 'textarea' },
    { key: 'targetAudience', label: 'Send to', type: 'select', options: AUDIENCE, required: true, default: 'ALL', help: 'Teachers can only send to their own classes or sections.' },
    { key: 'classId', label: 'Class', type: 'select', lookup: 'classes', help: 'For “A class” or “A section”.' },
    { key: 'sectionId', label: 'Section', type: 'select', lookup: 'sections', dependsOn: 'classId' },
    { key: 'startDate', label: 'Show from', type: 'date', required: true }, { key: 'endDate', label: 'Show until', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', default: 'PUBLISHED', options: [{ value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Draft' }, { value: 'ARCHIVED', label: 'Archived' }] },
  ],
  create: ['ADMIN', 'TEACHER'], edit: ['ADMIN', 'TEACHER'], remove: ['ADMIN', 'TEACHER'],
  emptyText: 'No announcements right now.',
};

export const EVENTS: CrudConfig = {
  title: 'Events', entity: 'Event', endpoint: '/events', defaultSort: 'eventDate,asc',
  columns: [
    { key: 'title', label: 'Event', sort: 'title' }, { key: 'eventDate', label: 'Date', type: 'date', sort: 'eventDate' },
    { key: 'startTime', label: 'Time', get: r => (r.startTime ? r.startTime.slice(0, 5) + (r.endTime ? ' – ' + r.endTime.slice(0, 5) : '') : '') },
    { key: 'location', label: 'Where' }, { key: 'status', label: 'Status', type: 'badge' },
  ],
  fields: [
    { key: 'title', label: 'Title', required: true, full: true }, { key: 'description', label: 'Details', type: 'textarea' },
    { key: 'eventDate', label: 'Date', type: 'date', required: true }, { key: 'location', label: 'Location' },
    { key: 'startTime', label: 'Starts', type: 'time' }, { key: 'endTime', label: 'Ends', type: 'time' },
    { key: 'targetAudience', label: 'For', type: 'select', default: 'ALL', options: AUDIENCE.slice(0, 4) },
    { key: 'status', label: 'Status', type: 'select', default: 'SCHEDULED', options: [{ value: 'SCHEDULED', label: 'Scheduled' }, { value: 'CANCELLED', label: 'Cancelled' }] },
  ],
  create: ['ADMIN'], edit: ['ADMIN'], remove: ['ADMIN'], emptyText: 'No events scheduled.',
};

export const AUDIT_LOGS: CrudConfig = {
  title: 'Audit log', subtitle: 'Who changed what, and when.', entity: 'Entry', endpoint: '/audit-logs', defaultSort: 'createdAt,desc', fields: [],
  columns: [
    { key: 'createdAt', label: 'When', type: 'datetime', sort: 'createdAt' }, { key: 'action', label: 'Action', sort: 'action' },
    { key: 'entityType', label: 'Record', sort: 'entityType' }, { key: 'entityId', label: 'ID' },
    { key: 'userId', label: 'User ID' }, { key: 'username', label: 'Username' }, { key: 'ipAddress', label: 'IP address' },
    { key: 'oldValue', label: 'Previous values' }, { key: 'newValue', label: 'Updated values' },
  ],
  filters: [{
    key: 'action', label: 'Any action',
    options: ['LOGIN', 'LOGIN_FAILED', 'CREATE', 'UPDATE', 'DELETE', 'BULK_IMPORT', 'ATTENDANCE_UPDATE', 'ENTER_MARKS', 'MARK_UPDATE', 'APPROVE_LEAVE', 'PAYMENT', 'FEE_UPDATE'].map(v => ({ value: v, label: v.replace(/_/g, ' ').toLowerCase() })),
  }],
};
