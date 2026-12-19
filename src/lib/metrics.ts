import {
  Department,
  FacultyMember,
  FacultyPerformanceRow,
  KpiBreakdownItem,
  KpiDefinition,
  PeriodType,
  WorkCategory,
  WorkLog,
} from '../types';
import { formatMonthLabel, roundHours } from './dates';

export function filterLogsByPeriod(
  logs: WorkLog[],
  periodType: PeriodType,
  periodKey: string,
  departmentId?: string
): WorkLog[] {
  return logs.filter((log) => {
    if (departmentId && departmentId !== 'all' && log.departmentId !== departmentId) {
      return false;
    }
    if (periodType === 'month') {
      return log.entryDate.startsWith(periodKey);
    }
    if (periodType === 'semester') {
      return log.semester === periodKey;
    }
    if (periodType === 'session') {
      return log.session === periodKey;
    }
    return true;
  });
}

function getPeriodMultiplier(periodType: PeriodType, logs: WorkLog[]): number {
  if (periodType === 'month') return 1;
  const distinctMonths = new Set(logs.map((l) => l.entryDate.slice(0, 7))).size;
  if (periodType === 'semester') return Math.max(distinctMonths, 3);
  return Math.max(distinctMonths, 6);
}

function categorizeBucket(
  category: WorkCategory | undefined,
  categoryName: string
): 'teaching' | 'research' | 'admin' | 'other' {
  const key = (category?.code || categoryName || '').toLowerCase();
  if (key.includes('teach') || key.includes('lect')) return 'teaching';
  if (key.includes('research') || key.includes('pub')) return 'research';
  if (key.includes('admin') || key.includes('gov')) return 'admin';
  return 'other';
}

export interface ComputePerformanceInput {
  logs: WorkLog[];
  faculty: FacultyMember[];
  departments: Department[];
  categories: WorkCategory[];
  kpis: KpiDefinition[];
  periodType: PeriodType;
  periodKey: string;
  departmentId?: string;
}

export function computeFacultyPerformance({
  logs,
  faculty,
  departments,
  categories,
  kpis,
  periodType,
  periodKey,
  departmentId = 'all',
}: ComputePerformanceInput): FacultyPerformanceRow[] {
  const scopedLogs = filterLogsByPeriod(logs, periodType, periodKey, departmentId);
  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const activeKpis = kpis.filter((k) => k.active);
  const totalWeight = activeKpis.reduce((sum, k) => sum + k.weight, 0);
  const multiplier = getPeriodMultiplier(periodType, scopedLogs);

  const memberMap = new Map<string, FacultyMember>();
  for (const m of faculty) {
    if (departmentId !== 'all' && m.departmentId !== departmentId) continue;
    memberMap.set(m.id, m);
  }

  // Also include faculty names found directly in logs (useful for faculty role views without directory email access)
  for (const log of scopedLogs) {
    if (!memberMap.has(log.facultyMemberId)) {
      memberMap.set(log.facultyMemberId, {
        id: log.facultyMemberId,
        name: log.facultyName,
        email: '',
        employeeId: log.facultyMemberId,
        designation: 'Faculty',
        departmentId: log.departmentId,
        role: 'faculty',
        active: true,
      });
    }
  }

  const rows: FacultyPerformanceRow[] = [];

  for (const member of memberMap.values()) {
    const memberLogs = scopedLogs.filter((l) => l.facultyMemberId === member.id);
    const dept = deptMap.get(member.departmentId);

    let teachingHours = 0;
    let researchHours = 0;
    let adminHours = 0;
    let otherHours = 0;
    let lectureCount = 0;
    let studentsReached = 0;
    let approvedLogs = 0;
    const daySet = new Set<string>();

    for (const log of memberLogs) {
      const cat = catMap.get(log.categoryId);
      const bucket = categorizeBucket(cat, log.categoryName);
      if (bucket === 'teaching') teachingHours += log.hours;
      else if (bucket === 'research') researchHours += log.hours;
      else if (bucket === 'admin') adminHours += log.hours;
      else otherHours += log.hours;

      if (cat?.requiresLectureDetails || log.lectureCourseCode) {
        lectureCount += 1;
        studentsReached += log.lectureStudents || 0;
      }
      if (log.status === 'approved') approvedLogs += 1;
      daySet.add(log.entryDate);
    }

    const totalHours = roundHours(teachingHours + researchHours + adminHours + otherHours);

    // Weighted custom KPI scoring
    const kpiBreakdown: KpiBreakdownItem[] = [];
    let score = 0;

    if (activeKpis.length > 0 && totalWeight > 0) {
      for (const kpi of activeKpis) {
        let actual = 0;
        if (kpi.unit === 'hours') {
          actual = memberLogs
            .filter((l) => kpi.categoryId === 'all' || l.categoryId === kpi.categoryId || l.kpiId === kpi.id)
            .reduce((s, l) => s + l.hours, 0);
        } else if (kpi.unit === 'lectures') {
          actual = memberLogs.filter((l) => {
            const cat = catMap.get(l.categoryId);
            return cat?.requiresLectureDetails || Boolean(l.lectureCourseCode) || l.kpiId === kpi.id;
          }).length;
        } else if (kpi.unit === 'students') {
          actual = memberLogs.reduce((s, l) => s + (l.lectureStudents || 0), 0);
        } else if (kpi.unit === 'days') {
          actual = daySet.size;
        }

        const kpiTarget = roundHours(kpi.monthlyTarget * multiplier);
        const attainmentPct = kpiTarget > 0 ? Math.min(120, Math.round((actual / kpiTarget) * 100)) : 0;
        const normalizedWeight = kpi.weight / totalWeight;
        const weightedPoints = Math.min(100, attainmentPct) * normalizedWeight;
        score += weightedPoints;

        kpiBreakdown.push({
          kpiId: kpi.id,
          name: kpi.name,
          unit: kpi.unit,
          actual: roundHours(actual),
          target: kpiTarget,
          weight: kpi.weight,
          attainmentPct: Math.min(100, attainmentPct),
          weightedPoints: Math.round(weightedPoints * 10) / 10,
        });
      }
      score = Math.round(score * 10) / 10;
    } else {
      score = 0;
    }

    rows.push({
      facultyMemberId: member.id,
      facultyName: member.name,
      email: member.email,
      employeeId: member.employeeId,
      designation: member.designation,
      departmentId: member.departmentId,
      departmentName: dept?.name || 'Unassigned',
      departmentCode: dept?.code || 'GEN',
      teachingHours: roundHours(teachingHours),
      researchHours: roundHours(researchHours),
      adminHours: roundHours(adminHours),
      otherHours: roundHours(otherHours),
      totalHours,
      lectureCount,
      studentsReached,
      activeDays: daySet.size,
      approvedLogs,
      totalLogs: memberLogs.length,
      score,
      rank: 0,
      kpiBreakdown,
    });
  }

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.totalHours - a.totalHours;
  });

  rows.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  return rows;
}

export interface DepartmentBestPerformer {
  department: Department;
  performer: FacultyPerformanceRow | null;
  totalHours: number;
  facultyCount: number;
}

export function computeDepartmentBestPerformers(
  input: Omit<ComputePerformanceInput, 'departmentId'>
): DepartmentBestPerformer[] {
  return input.departments.map((department) => {
    const rows = computeFacultyPerformance({
      ...input,
      departmentId: department.id,
    });
    const performer = rows.length > 0 && rows[0].totalHours > 0 ? rows[0] : null;
    const totalHours = roundHours(rows.reduce((s, r) => s + r.totalHours, 0));
    return {
      department,
      performer,
      totalHours,
      facultyCount: rows.length,
    };
  });
}

export function buildDepartmentWorkloadSeries(
  logs: WorkLog[],
  departments: Department[],
  categories: WorkCategory[],
  periodType: PeriodType,
  periodKey: string
) {
  const scopedLogs = filterLogsByPeriod(logs, periodType, periodKey, 'all');
  const catMap = new Map(categories.map((c) => [c.id, c]));

  return departments.map((dept) => {
    const deptLogs = scopedLogs.filter((l) => l.departmentId === dept.id);
    let Teaching = 0;
    let Research = 0;
    let Administrative = 0;
    let Other = 0;

    for (const l of deptLogs) {
      const bucket = categorizeBucket(catMap.get(l.categoryId), l.categoryName);
      if (bucket === 'teaching') Teaching += l.hours;
      else if (bucket === 'research') Research += l.hours;
      else if (bucket === 'admin') Administrative += l.hours;
      else Other += l.hours;
    }

    return {
      name: dept.code,
      fullName: dept.name,
      Teaching: roundHours(Teaching),
      Research: roundHours(Research),
      Administrative: roundHours(Administrative),
      Other: roundHours(Other),
    };
  });
}

export function buildMonthlyTrendSeries(
  logs: WorkLog[],
  categories: WorkCategory[],
  monthKeys: string[],
  departmentId = 'all'
) {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const ordered = [...monthKeys].reverse();

  return ordered.map((mk) => {
    const mLogs = logs.filter(
      (l) => l.entryDate.startsWith(mk) && (departmentId === 'all' || l.departmentId === departmentId)
    );
    let Teaching = 0;
    let Research = 0;
    let Administrative = 0;
    let Other = 0;

    for (const l of mLogs) {
      const bucket = categorizeBucket(catMap.get(l.categoryId), l.categoryName);
      if (bucket === 'teaching') Teaching += l.hours;
      else if (bucket === 'research') Research += l.hours;
      else if (bucket === 'admin') Administrative += l.hours;
      else Other += l.hours;
    }

    return {
      monthKey: mk,
      label: formatMonthLabel(mk).split(' ')[0].slice(0, 3),
      Teaching: roundHours(Teaching),
      Research: roundHours(Research),
      Administrative: roundHours(Administrative),
      Other: roundHours(Other),
      Total: roundHours(Teaching + Research + Administrative + Other),
    };
  });
}

export function buildCategoryMixSeries(
  logs: WorkLog[],
  categories: WorkCategory[]
) {
  const totals = new Map<string, { name: string; color: string; hours: number }>();
  for (const cat of categories) {
    totals.set(cat.id, { name: cat.name, color: cat.color, hours: 0 });
  }
  for (const log of logs) {
    const existing = totals.get(log.categoryId);
    if (existing) {
      existing.hours = roundHours(existing.hours + log.hours);
    } else {
      totals.set(log.categoryId, { name: log.categoryName, color: '#64748B', hours: roundHours(log.hours) });
    }
  }
  return Array.from(totals.values()).filter((item) => item.hours > 0);
}
