import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  clampNumber,
  cleanString,
  db,
  handleFirestoreError,
  makeSafeId,
  OperationType,
} from '../lib/firebase';
import { dateStrToTimestamp, getCurrentMonthKey } from '../lib/dates';
import { seedSampleInstitutionData } from '../lib/seedData';
import {
  Department,
  FacultyMember,
  FacultyRole,
  FIELD_LIMITS,
  Goal,
  GoalScope,
  GoalStatus,
  InstitutionSettings,
  KpiDefinition,
  KpiUnit,
  MonthlyReport,
  PeriodType,
  WorkCategory,
  WorkLog,
  WorkLogStatus,
} from '../types';
import { useAuth } from './AuthContext';

export interface WorkLogInput {
  id?: string;
  facultyMemberId: string;
  facultyName: string;
  departmentId: string;
  categoryId: string;
  categoryName: string;
  kpiId?: string;
  entryDate: string;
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
}

interface DataContextValue {
  loading: boolean;
  seeding: boolean;
  departments: Department[];
  facultyMembers: FacultyMember[];
  categories: WorkCategory[];
  kpis: KpiDefinition[];
  goals: Goal[];
  workLogs: WorkLog[];
  monthlyReports: MonthlyReport[];
  settings: InstitutionSettings;
  refreshAll: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  saveDepartment: (data: { id?: string; name: string; code: string; description?: string; headEmail?: string; headName?: string }) => Promise<void>;
  deleteDepartment: (id: string) => Promise<void>;
  saveFacultyMember: (data: { id?: string; name: string; email: string; employeeId: string; designation: string; departmentId: string; role: FacultyRole; active: boolean }) => Promise<void>;
  deleteFacultyMember: (id: string) => Promise<void>;
  saveCategory: (data: { id?: string; name: string; code: string; color: string; isSystem?: boolean; requiresLectureDetails: boolean; requiresAdminDetails: boolean; description?: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveKpi: (data: { id?: string; name: string; description?: string; categoryId: string; unit: KpiUnit; monthlyTarget: number; weight: number; active: boolean }) => Promise<void>;
  deleteKpi: (id: string) => Promise<void>;
  saveGoal: (data: { id?: string; title: string; description?: string; scope: GoalScope; departmentId: string; facultyMemberId?: string; kpiId?: string; targetValue: number; currentValue: number; periodType: PeriodType; periodKey: string; status: GoalStatus }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  saveWorkLog: (data: WorkLogInput) => Promise<void>;
  reviewWorkLog: (logId: string, status: WorkLogStatus, remarks: string) => Promise<void>;
  deleteWorkLog: (logId: string) => Promise<void>;
  saveMonthlyReport: (data: Omit<MonthlyReport, 'id' | 'createdAt' | 'updatedAt' | 'generatedByUid' | 'generatedByName'>) => Promise<void>;
  saveSettings: (data: Omit<InstitutionSettings, 'id' | 'updatedAt'>) => Promise<void>;
}

const DEFAULT_SETTINGS: InstitutionSettings = {
  id: 'academic_config',
  institutionName: 'FacultyLedger Institution',
  currentSession: '2026-27',
  currentSemester: 'Fall 2026',
  availableSessions: ['2026-27', '2025-26'],
  availableSemesters: ['Fall 2026', 'Spring 2026', 'Spring 2027'],
  editWindowDays: 2,
  seeded: false,
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, profile, isMainAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [facultyMembers, setFacultyMembers] = useState<FacultyMember[]>([]);
  const [categories, setCategories] = useState<WorkCategory[]>([]);
  const [kpis, setKpis] = useState<KpiDefinition[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>([]);
  const [settings, setSettings] = useState<InstitutionSettings>(DEFAULT_SETTINGS);

  const refreshAll = useCallback(async () => {
    if (!authReady || !firebaseUser || !profile) return;
    setLoading(true);
    try {
      const uid = firebaseUser.uid;
      const role = profile.role;
      const deptId = profile.departmentId;

      // Global non-PII catalog reads
      const [deptRes, catRes, kpiRes, setRes] = await Promise.all([
        getDocs(query(collection(db, 'departments'), limit(50))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'departments')),
        getDocs(query(collection(db, 'categories'), limit(50))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'categories')),
        getDocs(query(collection(db, 'kpis'), limit(50))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'kpis')),
        getDocs(query(collection(db, 'settings'), limit(10))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'settings')),
      ]);

      setDepartments(deptRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) })));
      setCategories(catRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkCategory, 'id'>) })));
      setKpis(kpiRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KpiDefinition, 'id'>) })));
      const cfg = setRes.docs.find((d) => d.id === 'academic_config');
      if (cfg) {
        setSettings({ id: cfg.id, ...(cfg.data() as Omit<InstitutionSettings, 'id'>) });
      } else {
        setSettings(DEFAULT_SETTINGS);
      }

      // Scoped RBAC reads
      if (role === 'admin' || isMainAdmin) {
        const [facRes, goalRes, logRes, repRes] = await Promise.all([
          getDocs(query(collection(db, 'facultyMembers'), limit(200))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'facultyMembers')),
          getDocs(query(collection(db, 'goals'), limit(150))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'goals')),
          getDocs(query(collection(db, 'workLogs'), limit(400))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'workLogs')),
          getDocs(query(collection(db, 'monthlyReports'), limit(100))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'monthlyReports')),
        ]);
        setFacultyMembers(facRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FacultyMember, 'id'>) })));
        setGoals(goalRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) })));
        setWorkLogs(
          logRes.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkLog, 'id'>) }))
            .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
        );
        setMonthlyReports(
          repRes.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MonthlyReport, 'id'>) }))
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
        );
      } else if (role === 'dept_head' && deptId) {
        const [facRes, goalRes, logRes, repRes] = await Promise.all([
          getDocs(query(collection(db, 'facultyMembers'), where('departmentId', '==', deptId), limit(150))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'facultyMembers')),
          getDocs(query(collection(db, 'goals'), where('departmentId', '==', deptId), limit(100))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'goals')),
          getDocs(query(collection(db, 'workLogs'), where('departmentId', '==', deptId), limit(300))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'workLogs')),
          getDocs(query(collection(db, 'monthlyReports'), where('departmentId', '==', deptId), limit(60))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'monthlyReports')),
        ]);
        setFacultyMembers(facRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FacultyMember, 'id'>) })));
        setGoals(goalRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) })));
        setWorkLogs(
          logRes.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkLog, 'id'>) }))
            .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
        );
        setMonthlyReports(
          repRes.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MonthlyReport, 'id'>) }))
            .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
        );
      } else {
        // Faculty user
        const [facRes, goalRes, logRes] = await Promise.all([
          getDocs(query(collection(db, 'facultyMembers'), where('linkedUid', '==', uid), limit(5))).catch(() => ({ docs: [] })),
          deptId
            ? getDocs(query(collection(db, 'goals'), where('departmentId', '==', deptId), limit(80))).catch(() => ({ docs: [] }))
            : Promise.resolve({ docs: [] }),
          deptId
            ? getDocs(query(collection(db, 'workLogs'), where('departmentId', '==', deptId), limit(250))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'workLogs'))
            : getDocs(query(collection(db, 'workLogs'), where('ownerUid', '==', uid), limit(150))).catch((e) => handleFirestoreError(e, OperationType.LIST, 'workLogs')),
        ]);
        setFacultyMembers(facRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FacultyMember, 'id'>) })));
        setGoals(goalRes.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) })));
        setWorkLogs(
          logRes.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WorkLog, 'id'>) }))
            .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
        );
        setMonthlyReports([]);
      }
    } finally {
      setLoading(false);
    }
  }, [authReady, firebaseUser, profile, isMainAdmin]);

  useEffect(() => {
    if (authReady && firebaseUser && profile) {
      void refreshAll();
    } else if (authReady && !firebaseUser) {
      setDepartments([]);
      setFacultyMembers([]);
      setCategories([]);
      setKpis([]);
      setGoals([]);
      setWorkLogs([]);
      setMonthlyReports([]);
    }
  }, [authReady, firebaseUser, profile, refreshAll]);

  async function loadSampleData() {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await seedSampleInstitutionData(firebaseUser.uid);
      await refreshAll();
    } finally {
      setSeeding(false);
    }
  }

  async function saveDepartment(data: { id?: string; name: string; code: string; description?: string; headEmail?: string; headName?: string }) {
    const id = data.id || makeSafeId('dept');
    const isEdit = Boolean(data.id);
    const payload = {
      name: cleanString(data.name, FIELD_LIMITS.name),
      code: cleanString(data.code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''), FIELD_LIMITS.deptCode),
      description: cleanString(data.description, FIELD_LIMITS.description),
      headEmail: cleanString((data.headEmail || '').toLowerCase(), FIELD_LIMITS.email),
      headName: cleanString(data.headName, FIELD_LIMITS.name),
      headUid: isEdit ? (departments.find((d) => d.id === id)?.headUid || '') : '',
      updatedAt: serverTimestamp(),
    };
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'departments', id), payload);
      } else {
        await setDoc(doc(db, 'departments', id), { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `departments/${id}`);
    }
  }

  async function deleteDepartment(id: string) {
    try {
      await deleteDoc(doc(db, 'departments', id));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `departments/${id}`);
    }
  }

  async function saveFacultyMember(data: { id?: string; name: string; email: string; employeeId: string; designation: string; departmentId: string; role: FacultyRole; active: boolean }) {
    const id = data.id || makeSafeId('fac');
    const isEdit = Boolean(data.id);
    const existing = isEdit ? facultyMembers.find((f) => f.id === id) : undefined;
    const emailClean = cleanString(data.email.toLowerCase(), FIELD_LIMITS.email);
    const payload = {
      name: cleanString(data.name, FIELD_LIMITS.name),
      email: emailClean,
      employeeId: cleanString(data.employeeId, FIELD_LIMITS.employeeId),
      designation: cleanString(data.designation, FIELD_LIMITS.designation),
      departmentId: data.departmentId,
      role: data.role,
      linkedUid: existing?.linkedUid || '',
      active: data.active,
      updatedAt: serverTimestamp(),
    };
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'facultyMembers', id), payload);
      } else {
        await setDoc(doc(db, 'facultyMembers', id), { ...payload, createdAt: serverTimestamp() });
      }

      // If assigned as Department Head, sync department headEmail & headName
      if (data.role === 'dept_head' && data.departmentId) {
        await updateDoc(doc(db, 'departments', data.departmentId), {
          headEmail: emailClean,
          headName: payload.name,
          headUid: existing?.linkedUid || '',
          updatedAt: serverTimestamp(),
        });
      }

      // If linked to an existing auth user profile, update their role & department
      if (existing?.linkedUid) {
        await updateDoc(doc(db, 'users', existing.linkedUid), {
          role: data.role,
          departmentId: data.departmentId,
          designation: payload.designation,
          facultyMemberId: id,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `facultyMembers/${id}`);
    }
  }

  async function deleteFacultyMember(id: string) {
    try {
      await deleteDoc(doc(db, 'facultyMembers', id));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `facultyMembers/${id}`);
    }
  }

  async function saveCategory(data: { id?: string; name: string; code: string; color: string; isSystem?: boolean; requiresLectureDetails: boolean; requiresAdminDetails: boolean; description?: string }) {
    const id = data.id || makeSafeId('cat');
    const isEdit = Boolean(data.id);
    const payload = {
      name: cleanString(data.name, FIELD_LIMITS.categoryName),
      code: cleanString(data.code.toLowerCase().replace(/[^a-z0-9_-]/g, ''), FIELD_LIMITS.code),
      color: cleanString(data.color || '#6D4C9E', 16),
      isSystem: Boolean(data.isSystem),
      requiresLectureDetails: Boolean(data.requiresLectureDetails),
      requiresAdminDetails: Boolean(data.requiresAdminDetails),
      description: cleanString(data.description, 240),
      updatedAt: serverTimestamp(),
    };
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'categories', id), payload);
      } else {
        await setDoc(doc(db, 'categories', id), { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `categories/${id}`);
    }
  }

  async function deleteCategory(id: string) {
    try {
      await deleteDoc(doc(db, 'categories', id));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
    }
  }

  async function saveKpi(data: { id?: string; name: string; description?: string; categoryId: string; unit: KpiUnit; monthlyTarget: number; weight: number; active: boolean }) {
    const id = data.id || makeSafeId('kpi');
    const isEdit = Boolean(data.id);
    const payload = {
      name: cleanString(data.name, 100),
      description: cleanString(data.description, 300),
      categoryId: cleanString(data.categoryId || 'all', FIELD_LIMITS.id),
      unit: data.unit,
      monthlyTarget: clampNumber(data.monthlyTarget, 1, 5000),
      weight: clampNumber(data.weight, 0, 100),
      active: Boolean(data.active),
      updatedAt: serverTimestamp(),
    };
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'kpis', id), payload);
      } else {
        await setDoc(doc(db, 'kpis', id), { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `kpis/${id}`);
    }
  }

  async function deleteKpi(id: string) {
    try {
      await deleteDoc(doc(db, 'kpis', id));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `kpis/${id}`);
    }
  }

  async function saveGoal(data: { id?: string; title: string; description?: string; scope: GoalScope; departmentId: string; facultyMemberId?: string; kpiId?: string; targetValue: number; currentValue: number; periodType: PeriodType; periodKey: string; status: GoalStatus }) {
    if (!firebaseUser) return;
    const id = data.id || makeSafeId('goal');
    const isEdit = Boolean(data.id);
    const targetVal = clampNumber(data.targetValue, 1, 10000);
    const currentVal = clampNumber(data.currentValue, 0, 10000);
    const autoStatus: GoalStatus = currentVal >= targetVal ? 'achieved' : data.status;

    const payload = {
      title: cleanString(data.title, FIELD_LIMITS.goalTitle),
      description: cleanString(data.description, FIELD_LIMITS.description),
      scope: data.scope,
      departmentId: data.departmentId,
      facultyMemberId: cleanString(data.facultyMemberId, FIELD_LIMITS.id),
      kpiId: cleanString(data.kpiId, FIELD_LIMITS.id),
      targetValue: targetVal,
      currentValue: currentVal,
      periodType: data.periodType,
      periodKey: cleanString(data.periodKey || getCurrentMonthKey(), FIELD_LIMITS.periodKey),
      status: autoStatus,
      updatedAt: serverTimestamp(),
    };
    try {
      if (isEdit) {
        await updateDoc(doc(db, 'goals', id), payload);
      } else {
        await setDoc(doc(db, 'goals', id), {
          ...payload,
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `goals/${id}`);
    }
  }

  async function deleteGoal(id: string) {
    try {
      await deleteDoc(doc(db, 'goals', id));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `goals/${id}`);
    }
  }

  async function saveWorkLog(data: WorkLogInput) {
    if (!firebaseUser) return;
    const id = data.id || makeSafeId('log');
    const isEdit = Boolean(data.id);

    const common = {
      categoryId: data.categoryId,
      categoryName: cleanString(data.categoryName, FIELD_LIMITS.categoryName),
      kpiId: cleanString(data.kpiId, FIELD_LIMITS.id),
      hours: clampNumber(data.hours, 0.25, 16),
      title: cleanString(data.title, FIELD_LIMITS.title),
      description: cleanString(data.description, FIELD_LIMITS.logDescription),
      lectureCourseCode: cleanString(data.lectureCourseCode, FIELD_LIMITS.courseCode),
      lectureSubject: cleanString(data.lectureSubject, FIELD_LIMITS.subject),
      lectureBatch: cleanString(data.lectureBatch, FIELD_LIMITS.batch),
      lectureMode: cleanString(data.lectureMode, FIELD_LIMITS.mode),
      lectureStudents: clampNumber(Number(data.lectureStudents || 0), 0, 2000),
      adminReference: cleanString(data.adminReference, FIELD_LIMITS.adminRef),
      status: 'submitted' as WorkLogStatus,
      updatedAt: serverTimestamp(),
    };

    try {
      if (isEdit) {
        await updateDoc(doc(db, 'workLogs', id), common);
      } else {
        await setDoc(doc(db, 'workLogs', id), {
          ...common,
          facultyMemberId: data.facultyMemberId,
          facultyName: cleanString(data.facultyName, FIELD_LIMITS.name),
          ownerUid: firebaseUser.uid,
          departmentId: data.departmentId,
          entryDate: data.entryDate,
          entryTimestamp: dateStrToTimestamp(data.entryDate),
          semester: cleanString(data.semester, FIELD_LIMITS.periodKey),
          session: cleanString(data.session, FIELD_LIMITS.periodKey),
          reviewerRemarks: '',
          reviewedByUid: '',
          createdAt: serverTimestamp(),
        });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, `workLogs/${id}`);
    }
  }

  async function reviewWorkLog(logId: string, status: WorkLogStatus, remarks: string) {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'workLogs', logId), {
        status,
        reviewerRemarks: cleanString(remarks, FIELD_LIMITS.remarks),
        reviewedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workLogs/${logId}`);
    }
  }

  async function deleteWorkLog(logId: string) {
    try {
      await deleteDoc(doc(db, 'workLogs', logId));
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workLogs/${logId}`);
    }
  }

  async function saveMonthlyReport(
    data: Omit<MonthlyReport, 'id' | 'createdAt' | 'updatedAt' | 'generatedByUid' | 'generatedByName'>
  ) {
    if (!firebaseUser || !profile) return;
    const id = `rep_${data.departmentId}_${data.monthKey}`.replace(/[^a-zA-Z0-9_-]/g, '');
    const existing = monthlyReports.find((r) => r.id === id);
    const payload = {
      departmentId: data.departmentId,
      departmentName: cleanString(data.departmentName, FIELD_LIMITS.name),
      monthKey: data.monthKey,
      semester: cleanString(data.semester, FIELD_LIMITS.periodKey),
      session: cleanString(data.session, FIELD_LIMITS.periodKey),
      totalFaculty: clampNumber(data.totalFaculty, 0, 5000),
      totalHours: clampNumber(data.totalHours, 0, 100000),
      teachingHours: clampNumber(data.teachingHours, 0, 100000),
      researchHours: clampNumber(data.researchHours, 0, 100000),
      adminHours: clampNumber(data.adminHours, 0, 100000),
      otherHours: clampNumber(data.otherHours, 0, 100000),
      topPerformerName: cleanString(data.topPerformerName, FIELD_LIMITS.name),
      topPerformerScore: clampNumber(Number(data.topPerformerScore || 0), 0, 100),
      summaryNotes: cleanString(data.summaryNotes, FIELD_LIMITS.logDescription),
      updatedAt: serverTimestamp(),
    };
    try {
      if (existing) {
        await updateDoc(doc(db, 'monthlyReports', id), payload);
      } else {
        await setDoc(doc(db, 'monthlyReports', id), {
          ...payload,
          generatedByUid: firebaseUser.uid,
          generatedByName: cleanString(profile.displayName, FIELD_LIMITS.name),
          createdAt: serverTimestamp(),
        });
      }
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, `monthlyReports/${id}`);
    }
  }

  async function saveSettings(data: Omit<InstitutionSettings, 'id' | 'updatedAt'>) {
    try {
      await setDoc(doc(db, 'settings', 'academic_config'), {
        institutionName: cleanString(data.institutionName, FIELD_LIMITS.institutionName),
        currentSession: cleanString(data.currentSession, FIELD_LIMITS.periodKey),
        currentSemester: cleanString(data.currentSemester, FIELD_LIMITS.periodKey),
        availableSessions: data.availableSessions.slice(0, 10).map((s) => cleanString(s, FIELD_LIMITS.periodKey)),
        availableSemesters: data.availableSemesters.slice(0, 10).map((s) => cleanString(s, FIELD_LIMITS.periodKey)),
        editWindowDays: clampNumber(data.editWindowDays, 0, 30),
        seeded: Boolean(data.seeded),
        updatedAt: serverTimestamp(),
      });
      await refreshAll();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/academic_config');
    }
  }

  return (
    <DataContext.Provider
      value={{
        loading,
        seeding,
        departments,
        facultyMembers,
        categories,
        kpis,
        goals,
        workLogs,
        monthlyReports,
        settings,
        refreshAll,
        loadSampleData,
        saveDepartment,
        deleteDepartment,
        saveFacultyMember,
        deleteFacultyMember,
        saveCategory,
        deleteCategory,
        saveKpi,
        deleteKpi,
        saveGoal,
        deleteGoal,
        saveWorkLog,
        reviewWorkLog,
        deleteWorkLog,
        saveMonthlyReport,
        saveSettings,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
