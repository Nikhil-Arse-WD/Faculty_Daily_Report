import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'dept_head' | 'faculty';
export type FacultyRole = 'faculty' | 'dept_head';
export type KpiUnit = 'hours' | 'lectures' | 'students' | 'days';
export type GoalScope = 'department' | 'faculty';
export type PeriodType = 'month' | 'semester' | 'session';
export type GoalStatus = 'active' | 'achieved' | 'at_risk';
export type WorkLogStatus = 'submitted' | 'approved' | 'needs_revision';
export type AppView = 'overview' | 'daily_log' | 'goals_kpis' | 'reports' | 'admin';

export const MAIN_ADMIN_EMAIL = 'nikhil130798@gmail.com';
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DEPT_CODE_PATTERN = /^[A-Z0-9_-]+$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const FIELD_LIMITS = {
  id: 128,
  email: 160,
  name: 120,
  code: 32,
  deptCode: 20,
  title: 160,
  goalTitle: 140,
  description: 400,
  logDescription: 1000,
  remarks: 500,
  designation: 120,
  employeeId: 64,
  periodKey: 40,
  categoryName: 80,
  courseCode: 40,
  subject: 160,
  batch: 80,
  mode: 40,
  adminRef: 160,
  institutionName: 160,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  departmentId: string;
  facultyMemberId?: string;
  designation?: string;
  employeeId?: string;
  photoURL?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  headEmail?: string;
  headName?: string;
  headUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FacultyMember {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  designation: string;
  departmentId: string;
  role: FacultyRole;
  linkedUid?: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkCategory {
  id: string;
  name: string;
  code: string;
  color: string;
  isSystem: boolean;
  requiresLectureDetails: boolean;
  requiresAdminDetails: boolean;
  description?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface KpiDefinition {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  unit: KpiUnit;
  monthlyTarget: number;
  weight: number;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Goal {
  id: string;
  title: string;
  description?: string;
  scope: GoalScope;
  departmentId: string;
  facultyMemberId?: string;
  kpiId?: string;
  targetValue: number;
  currentValue: number;
  periodType: PeriodType;
  periodKey: string;
  status: GoalStatus;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkLog {
  id: string;
  facultyMemberId: string;
  facultyName: string;
  ownerUid: string;
  departmentId: string;
  categoryId: string;
  categoryName: string;
  kpiId?: string;
  entryDate: string;
  entryTimestamp: Timestamp;
  hours: number;
  title: string;
  description?: string;
  semester: string;
  session: string;
  lectureCourseCode?: string;
  lectureSubject?: string;
  lectureBatch?: string;
  lectureMode?: string;
  lectureStudents?: number;
  adminReference?: string;
  status: WorkLogStatus;
  reviewerRemarks?: string;
  reviewedByUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MonthlyReport {
  id: string;
  departmentId: string;
  departmentName: string;
  monthKey: string;
  semester: string;
  session: string;
  totalFaculty: number;
  totalHours: number;
  teachingHours: number;
  researchHours: number;
  adminHours: number;
  otherHours: number;
  topPerformerName?: string;
  topPerformerScore?: number;
  summaryNotes?: string;
  generatedByUid: string;
  generatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InstitutionSettings {
  id: string;
  institutionName: string;
  currentSession: string;
  currentSemester: string;
  availableSessions: string[];
  availableSemesters: string[];
  editWindowDays: number;
  seeded: boolean;
  updatedAt?: Timestamp;
}

export interface KpiBreakdownItem {
  kpiId: string;
  name: string;
  unit: KpiUnit;
  actual: number;
  target: number;
  weight: number;
  attainmentPct: number;
  weightedPoints: number;
}

export interface FacultyPerformanceRow {
  facultyMemberId: string;
  facultyName: string;
  email: string;
  employeeId: string;
  designation: string;
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  teachingHours: number;
  researchHours: number;
  adminHours: number;
  otherHours: number;
  totalHours: number;
  lectureCount: number;
  studentsReached: number;
  activeDays: number;
  approvedLogs: number;
  totalLogs: number;
  score: number;
  rank: number;
  kpiBreakdown: KpiBreakdownItem[];
}

export interface PreviewLens {
  role: UserRole;
  departmentId: string;
  facultyMemberId: string;
}
