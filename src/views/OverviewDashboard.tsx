import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { Database, ArrowUpRight, Lock, Unlock, Award } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  getDateLockInfo,
  getRecentMonthKeys,
  getTodayDateStr,
} from '../lib/dates';
import {
  buildCategoryMixSeries,
  buildDepartmentWorkloadSeries,
  buildMonthlyTrendSeries,
  computeDepartmentBestPerformers,
  computeFacultyPerformance,
  filterLogsByPeriod,
} from '../lib/metrics';
import { exportReportToExcel, exportReportToPDF } from '../lib/exports';
import { AppView, FacultyPerformanceRow } from '../types';
import { PerformanceSpotlight } from '../components/PerformanceSpotlight';
import { FacultyDetailModal } from '../components/FacultyDetailModal';

interface OverviewDashboardProps {
  onNavigate: (view: AppView) => void;
}

export function OverviewDashboard({ onNavigate }: OverviewDashboardProps) {
  const {
    profile,
    effectiveRole,
    effectiveDepartmentId,
    effectiveFacultyMemberId,
    isMainAdmin,
  } = useAuth();
  const {
    loading,
    seeding,
    departments,
    facultyMembers,
    categories,
    kpis,
    goals,
    workLogs,
    settings,
    loadSampleData,
  } = useData();

  const monthOptions = useMemo(() => getRecentMonthKeys(6), []);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [inspectedRow, setInspectedRow] = useState<FacultyPerformanceRow | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const scopeDeptId = effectiveRole === 'admin' ? 'all' : effectiveDepartmentId;
  const activeDept = departments.find((d) => d.id === effectiveDepartmentId);

  const monthLogs = useMemo(
    () => filterLogsByPeriod(workLogs, 'month', selectedMonth, scopeDeptId),
    [workLogs, selectedMonth, scopeDeptId]
  );

  const monthRows = useMemo(
    () =>
      computeFacultyPerformance({
        logs: workLogs,
        faculty: facultyMembers,
        departments,
        categories,
        kpis,
        periodType: 'month',
        periodKey: selectedMonth,
        departmentId: scopeDeptId,
      }),
    [workLogs, facultyMembers, departments, categories, kpis, selectedMonth, scopeDeptId]
  );

  const semesterRows = useMemo(
    () =>
      computeFacultyPerformance({
        logs: workLogs,
        faculty: facultyMembers,
        departments,
        categories,
        kpis,
        periodType: 'semester',
        periodKey: settings.currentSemester,
        departmentId: scopeDeptId,
      }),
    [workLogs, facultyMembers, departments, categories, kpis, settings.currentSemester, scopeDeptId]
  );

  const sessionRows = useMemo(
    () =>
      computeFacultyPerformance({
        logs: workLogs,
        faculty: facultyMembers,
        departments,
        categories,
        kpis,
        periodType: 'session',
        periodKey: settings.currentSession,
        departmentId: scopeDeptId,
      }),
    [workLogs, facultyMembers, departments, categories, kpis, settings.currentSession, scopeDeptId]
  );

  const deptBestMonthly = useMemo(
    () =>
      computeDepartmentBestPerformers({
        logs: workLogs,
        faculty: facultyMembers,
        departments,
        categories,
        kpis,
        periodType: 'month',
        periodKey: selectedMonth,
      }),
    [workLogs, facultyMembers, departments, categories, kpis, selectedMonth]
  );

  const deptWorkloadChart = useMemo(
    () => buildDepartmentWorkloadSeries(workLogs, departments, categories, 'month', selectedMonth),
    [workLogs, departments, categories, selectedMonth]
  );

  const trendChart = useMemo(
    () => buildMonthlyTrendSeries(workLogs, categories, monthOptions, scopeDeptId),
    [workLogs, categories, monthOptions, scopeDeptId]
  );

  const categoryMix = useMemo(
    () => buildCategoryMixSeries(monthLogs, categories),
    [monthLogs, categories]
  );

  const myRow = useMemo(
    () =>
      monthRows.find((r) => r.facultyMemberId === effectiveFacultyMemberId) ||
      monthRows.find((r) => r.facultyName === profile?.displayName) ||
      null,
    [monthRows, effectiveFacultyMemberId, profile?.displayName]
  );

  const myLogsForCategory = useMemo(
    () =>
      monthLogs.filter(
        (l) => l.facultyMemberId === effectiveFacultyMemberId || l.ownerUid === profile?.uid
      ),
    [monthLogs, effectiveFacultyMemberId, profile?.uid]
  );

  const myCategoryMix = useMemo(
    () => buildCategoryMixSeries(myLogsForCategory, categories),
    [myLogsForCategory, categories]
  );

  const scopedGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (effectiveRole === 'admin') return true;
        if (g.departmentId !== effectiveDepartmentId) return false;
        if (effectiveRole === 'faculty') {
          return g.scope === 'department' || g.facultyMemberId === effectiveFacultyMemberId;
        }
        return true;
      }),
    [goals, effectiveRole, effectiveDepartmentId, effectiveFacultyMemberId]
  );

  const bestMonthOverall = monthRows.length > 0 && monthRows[0].totalHours > 0 ? monthRows[0] : null;
  const bestSemester = semesterRows.length > 0 && semesterRows[0].totalHours > 0 ? semesterRows[0] : null;
  const bestSession = sessionRows.length > 0 && sessionRows[0].totalHours > 0 ? sessionRows[0] : null;

  const totalMonthHours = monthRows.reduce((s, r) => s + r.totalHours, 0);
  const totalTeachingHours = monthRows.reduce((s, r) => s + r.teachingHours, 0);
  const totalResearchHours = monthRows.reduce((s, r) => s + r.researchHours, 0);
  const totalLectures = monthRows.reduce((s, r) => s + r.lectureCount, 0);
  const avgScore =
    monthRows.length > 0
      ? monthRows.reduce((s, r) => s + r.score, 0) / monthRows.length
      : 0;

  async function handleSeed() {
    setSeedError(null);
    try {
      await loadSampleData();
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to seed sample data.');
    }
  }

  // Empty institutional state for fresh setup
  if (!loading && departments.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 max-w-2xl mx-auto mt-8 text-center">
        <Database className="w-8 h-8 text-[#1B3B6F] mx-auto mb-4" />
        <h2 className="font-display text-2xl font-semibold text-[#0F1B2D] mb-2">
          Set up your institution
        </h2>
        <p className="text-sm text-[#4A5769] leading-relaxed mb-6">
          {isMainAdmin
            ? 'Your database is ready. Load a complete sample institution (3 departments, faculty roster, KPIs, goals, and multi-month logs) to explore every dashboard and report, or create departments manually in Administration.'
            : 'The Main Administrator has not finished setting up departments and faculty assignments yet. Please check back shortly.'}
        </p>

        {seedError && (
          <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
            {seedError}
          </div>
        )}

        {isMainAdmin && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => void handleSeed()}
              disabled={seeding}
              className="px-5 py-2.5 bg-[#1B3B6F] hover:bg-[#142D56] text-white text-sm font-medium rounded-md transition-colors cursor-pointer disabled:opacity-60"
            >
              {seeding ? 'Loading sample data...' : 'Load Sample Institution Data'}
            </button>
            <button
              onClick={() => onNavigate('admin')}
              className="px-5 py-2.5 bg-white border border-[#E2E6EC] hover:bg-[#F6F7F9] text-[#0F1B2D] text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              Configure Manually
            </button>
          </div>
        )}
      </div>
    );
  }

  // Period filter bar shared across roles
  const periodBar = (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F1B2D] tracking-tight">
          {effectiveRole === 'admin'
            ? 'Institution Performance'
            : effectiveRole === 'dept_head'
            ? activeDept?.name || 'Department Performance'
            : `Welcome, ${profile?.displayName?.split(' ')[0] || 'Faculty'}`}
        </h2>
        <p className="text-sm text-[#4A5769] mt-0.5">
          {formatMonthLabel(selectedMonth)} · {settings.currentSemester} · Session {settings.currentSession}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <label htmlFor="overview-month-filter" className="text-xs text-[#4A5769] whitespace-nowrap">
          Reporting month
        </label>
        <select
          id="overview-month-filter"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-medium text-[#0F1B2D]"
        >
          {monthOptions.map((mk) => (
            <option key={mk} value={mk}>
              {formatMonthLabel(mk)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  // ---------------- MAIN ADMIN VIEW ----------------
  if (effectiveRole === 'admin') {
    return (
      <div className="space-y-8">
        {periodBar}

        {/* Institutional KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Total Logged Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
              {totalMonthHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1">
              {facultyMembers.length} faculty · {departments.length} departments
            </div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Teaching Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#1B3B6F] tabular-nums mt-1">
              {totalTeachingHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1 tabular-nums">
              {totalLectures} lectures delivered
            </div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Research Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#0F766E] tabular-nums mt-1">
              {totalResearchHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1 tabular-nums">
              {totalMonthHours > 0 ? Math.round((totalResearchHours / totalMonthHours) * 100) : 0}% of monthly load
            </div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Average KPI Score</div>
            <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
              {avgScore.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1">weighted index / 100</div>
          </div>
        </div>

        {/* Semester & Session Best Performers */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Institution Best Performers
            </h3>
            <button
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B6F] hover:underline cursor-pointer"
            >
              <span>Open full reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PerformanceSpotlight
              title="Best Performer of the Semester"
              periodLabel={settings.currentSemester}
              departmentContext="Institution-wide"
              performer={bestSemester}
              onInspect={(p) => setInspectedRow(p)}
            />
            <PerformanceSpotlight
              title="Best Performer of the Session"
              periodLabel={`Session ${settings.currentSession}`}
              departmentContext="Institution-wide"
              performer={bestSession}
              onInspect={(p) => setInspectedRow(p)}
            />
          </div>
        </div>

        {/* Department-wise Best Performer of the Month */}
        <div className="space-y-4">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
            Monthly Best Performer by Department — {formatMonthLabel(selectedMonth)}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {deptBestMonthly.map(({ department, performer, totalHours, facultyCount }) => (
              <PerformanceSpotlight
                key={department.id}
                title={`${department.code} Best Performer`}
                periodLabel={formatMonthLabel(selectedMonth)}
                departmentContext={`${facultyCount} faculty · ${totalHours.toFixed(1)}h`}
                performer={performer}
                onInspect={(p) => setInspectedRow(p)}
              />
            ))}
          </div>
        </div>

        {/* Charts Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D] mb-1">
              Workload by Department
            </h3>
            <p className="text-xs text-[#6D7A8C] mb-5">
              Hours across teaching, research, administrative, and custom categories
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptWorkloadChart} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E6EC',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Teaching" stackId="a" fill="#1B3B6F" />
                  <Bar dataKey="Research" stackId="a" fill="#0F766E" />
                  <Bar dataKey="Administrative" stackId="a" fill="#64748B" />
                  <Bar dataKey="Other" stackId="a" fill="#6D4C9E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D] mb-1">
              6-Month Hours Trend
            </h3>
            <p className="text-xs text-[#6D7A8C] mb-5">
              Cumulative institutional faculty effort by month
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChart} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E6EC',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="Total" stroke="#1B3B6F" fill="#1B3B6F" fillOpacity={0.12} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Faculty Evaluation Ranking Table */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Faculty Evaluation Summary — {formatMonthLabel(selectedMonth)}
            </h3>
            <span className="text-xs text-[#6D7A8C]">Click a name to inspect KPI breakdown</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
                <tr>
                  <th className="px-6 py-3 font-medium w-16">Rank</th>
                  <th className="px-4 py-3 font-medium">Faculty</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium text-right">Teaching</th>
                  <th className="px-4 py-3 font-medium text-right">Research</th>
                  <th className="px-4 py-3 font-medium text-right">Admin</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-6 py-3 font-medium text-right">KPI Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {monthRows.map((row) => (
                  <tr
                    key={row.facultyMemberId}
                    onClick={() => setInspectedRow(row)}
                    className="hover:bg-[#F6F7F9] cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-3 font-mono text-xs text-[#4A5769] tabular-nums">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-[#0F1B2D]">{row.facultyName}</div>
                      <div className="text-xs text-[#6D7A8C]">{row.designation}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A5769]">{row.departmentCode}</td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums text-[#0F1B2D]">
                      {row.teachingHours.toFixed(1)}h
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums text-[#0F1B2D]">
                      {row.researchHours.toFixed(1)}h
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums text-[#0F1B2D]">
                      {row.adminHours.toFixed(1)}h
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-right tabular-nums text-[#0F1B2D]">
                      {row.totalHours.toFixed(1)}h
                    </td>
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-right tabular-nums text-[#1B3B6F]">
                      {row.score.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {inspectedRow && (
          <FacultyDetailModal
            row={inspectedRow}
            logs={monthLogs}
            periodLabel={formatMonthLabel(selectedMonth)}
            onClose={() => setInspectedRow(null)}
            onExportPdf={() =>
              exportReportToPDF({
                institutionName: settings.institutionName,
                departmentName: inspectedRow.departmentName,
                periodType: 'month',
                periodKey: selectedMonth,
                rows: [inspectedRow],
                logs: monthLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
                generatedByName: profile?.displayName || 'Administrator',
              })
            }
            onExportExcel={() =>
              exportReportToExcel({
                institutionName: settings.institutionName,
                departmentName: inspectedRow.departmentName,
                periodType: 'month',
                periodKey: selectedMonth,
                rows: [inspectedRow],
                logs: monthLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
                generatedByName: profile?.displayName || 'Administrator',
              })
            }
          />
        )}
      </div>
    );
  }

  // ---------------- DEPARTMENT HEAD VIEW ----------------
  if (effectiveRole === 'dept_head') {
    return (
      <div className="space-y-8">
        {periodBar}

        {/* Department KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Department Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
              {totalMonthHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1">{monthRows.length} faculty members</div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Teaching Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#1B3B6F] tabular-nums mt-1">
              {totalTeachingHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1 tabular-nums">{totalLectures} lectures</div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Research Hours</div>
            <div className="font-mono text-2xl font-semibold text-[#0F766E] tabular-nums mt-1">
              {totalResearchHours.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1">logged this month</div>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="text-xs text-[#6D7A8C]">Dept. Avg KPI Score</div>
            <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
              {avgScore.toFixed(1)}
            </div>
            <div className="text-xs text-[#4A5769] mt-1">weighted index / 100</div>
          </div>
        </div>

        {/* Dept Best Performer Trio: Month / Semester / Session */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Department Top Performers
            </h3>
            <button
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B6F] hover:underline cursor-pointer"
            >
              <span>Export faculty reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <PerformanceSpotlight
              title="Best Performer of the Month"
              periodLabel={formatMonthLabel(selectedMonth)}
              departmentContext={activeDept?.code}
              performer={bestMonthOverall}
              onInspect={(p) => setInspectedRow(p)}
            />
            <PerformanceSpotlight
              title="Best Performer of the Semester"
              periodLabel={settings.currentSemester}
              departmentContext={activeDept?.code}
              performer={bestSemester}
              onInspect={(p) => setInspectedRow(p)}
            />
            <PerformanceSpotlight
              title="Best Performer of the Session"
              periodLabel={`Session ${settings.currentSession}`}
              departmentContext={activeDept?.code}
              performer={bestSession}
              onInspect={(p) => setInspectedRow(p)}
            />
          </div>
        </div>

        {/* Charts Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D] mb-1">
              Category Distribution
            </h3>
            <p className="text-xs text-[#6D7A8C] mb-4">
              {formatMonthLabel(selectedMonth)} hours breakdown
            </p>
            {categoryMix.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-[#6D7A8C]">
                No hours recorded for this month.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryMix}
                      dataKey="hours"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {categoryMix.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [`${Number(val).toFixed(1)} hrs`, 'Hours']}
                      contentStyle={{ border: '1px solid #E2E6EC', borderRadius: '6px', fontSize: '12px' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D] mb-1">
              Department Activity Trend
            </h3>
            <p className="text-xs text-[#6D7A8C] mb-4">
              Monthly hours across teaching, research, and administrative work
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendChart} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#4A5769', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ border: '1px solid #E2E6EC', borderRadius: '6px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Teaching" stackId="a" fill="#1B3B6F" />
                  <Bar dataKey="Research" stackId="a" fill="#0F766E" />
                  <Bar dataKey="Administrative" stackId="a" fill="#64748B" />
                  <Bar dataKey="Other" stackId="a" fill="#6D4C9E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Departmental Faculty Leaderboard */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Department Faculty Reports — {formatMonthLabel(selectedMonth)}
            </h3>
            <span className="text-xs text-[#6D7A8C]">Select a row to review or export</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
                <tr>
                  <th className="px-6 py-3 font-medium w-16">Rank</th>
                  <th className="px-4 py-3 font-medium">Faculty</th>
                  <th className="px-4 py-3 font-medium text-right">Teaching</th>
                  <th className="px-4 py-3 font-medium text-right">Research</th>
                  <th className="px-4 py-3 font-medium text-right">Admin</th>
                  <th className="px-4 py-3 font-medium text-right">Lectures</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-6 py-3 font-medium text-right">KPI Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {monthRows.map((row) => (
                  <tr
                    key={row.facultyMemberId}
                    onClick={() => setInspectedRow(row)}
                    className="hover:bg-[#F6F7F9] cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-3 font-mono text-xs text-[#4A5769] tabular-nums">#{row.rank}</td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-[#0F1B2D]">{row.facultyName}</div>
                      <div className="text-xs text-[#6D7A8C]">{row.designation}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{row.teachingHours.toFixed(1)}h</td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{row.researchHours.toFixed(1)}h</td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{row.adminHours.toFixed(1)}h</td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{row.lectureCount}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-right tabular-nums">{row.totalHours.toFixed(1)}h</td>
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-right tabular-nums text-[#1B3B6F]">{row.score.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {inspectedRow && (
          <FacultyDetailModal
            row={inspectedRow}
            logs={monthLogs}
            periodLabel={formatMonthLabel(selectedMonth)}
            onClose={() => setInspectedRow(null)}
            onExportPdf={() =>
              exportReportToPDF({
                institutionName: settings.institutionName,
                departmentName: activeDept?.name || inspectedRow.departmentName,
                periodType: 'month',
                periodKey: selectedMonth,
                rows: [inspectedRow],
                logs: monthLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
                generatedByName: profile?.displayName || 'Department Head',
              })
            }
            onExportExcel={() =>
              exportReportToExcel({
                institutionName: settings.institutionName,
                departmentName: activeDept?.name || inspectedRow.departmentName,
                periodType: 'month',
                periodKey: selectedMonth,
                rows: [inspectedRow],
                logs: monthLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
                generatedByName: profile?.displayName || 'Department Head',
              })
            }
          />
        )}
      </div>
    );
  }

  // ---------------- FACULTY VIEW ----------------
  const todayStr = getTodayDateStr();
  const editWindowDays = settings.editWindowDays ?? 2;
  const loggedToday = myLogsForCategory.some((l) => l.entryDate === todayStr);

  return (
    <div className="space-y-8">
      {periodBar}

      {/* Personal Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
          <div className="text-xs text-[#6D7A8C]">My Logged Hours</div>
          <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
            {(myRow?.totalHours || 0).toFixed(1)}
          </div>
          <div className="text-xs text-[#4A5769] mt-1 tabular-nums">
            {myRow?.activeDays || 0} active days logged
          </div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
          <div className="text-xs text-[#6D7A8C]">My KPI Score</div>
          <div className="font-mono text-2xl font-semibold text-[#1B3B6F] tabular-nums mt-1">
            {(myRow?.score || 0).toFixed(1)}
          </div>
          <div className="text-xs text-[#4A5769] mt-1">
            {myRow ? `Rank #${myRow.rank} in ${myRow.departmentCode}` : 'No entries yet'}
          </div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
          <div className="text-xs text-[#6D7A8C]">Lectures Delivered</div>
          <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-1">
            {myRow?.lectureCount || 0}
          </div>
          <div className="text-xs text-[#4A5769] mt-1 tabular-nums">
            {myRow?.studentsReached || 0} students reached
          </div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#6D7A8C]">Today&apos;s Entry</div>
            <div className="text-sm font-semibold text-[#0F1B2D] mt-1">
              {loggedToday ? 'Logged' : 'Pending'}
            </div>
          </div>
          <button
            onClick={() => onNavigate('daily_log')}
            className="text-xs font-medium text-[#1B3B6F] hover:underline text-left mt-2 cursor-pointer"
          >
            Open {editWindowDays}-day log window
          </button>
        </div>
      </div>

      {/* Department Recognition Trio */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#A66E14]" />
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
            Department Recognition — {activeDept?.name || 'Your Department'}
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <PerformanceSpotlight
            title="Month Best Performer"
            periodLabel={formatMonthLabel(selectedMonth)}
            performer={bestMonthOverall}
          />
          <PerformanceSpotlight
            title="Semester Best Performer"
            periodLabel={settings.currentSemester}
            performer={bestSemester}
          />
          <PerformanceSpotlight
            title="Session Best Performer"
            periodLabel={`Session ${settings.currentSession}`}
            performer={bestSession}
          />
        </div>
      </div>

      {/* Personal Time Split & Active Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D] mb-1">
            My Time Distribution
          </h3>
          <p className="text-xs text-[#6D7A8C] mb-4">{formatMonthLabel(selectedMonth)}</p>
          {myCategoryMix.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-sm text-[#6D7A8C] gap-3">
              <span>You have not logged hours this month yet.</span>
              <button
                onClick={() => onNavigate('daily_log')}
                className="px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Log First Activity
              </button>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={myCategoryMix} dataKey="hours" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={2}>
                    {myCategoryMix.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: unknown) => [`${Number(val).toFixed(1)} hrs`, 'Hours']} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Active Goals
            </h3>
            <button
              onClick={() => onNavigate('goals_kpis')}
              className="text-xs font-medium text-[#1B3B6F] hover:underline cursor-pointer"
            >
              Manage goals
            </button>
          </div>
          {scopedGoals.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#6D7A8C]">
              No active goals assigned yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EC]">
              {scopedGoals.slice(0, 4).map((g) => {
                const pct = Math.min(100, Math.round((g.currentValue / g.targetValue) * 100));
                return (
                  <div key={g.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-4 text-sm mb-1.5">
                      <span className="font-medium text-[#0F1B2D] truncate">{g.title}</span>
                      <span className="font-mono text-xs text-[#4A5769] tabular-nums shrink-0">
                        {g.currentValue} / {g.targetValue} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#E2E6EC] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${g.status === 'achieved' ? 'bg-[#15803D]' : g.status === 'at_risk' ? 'bg-[#D97706]' : 'bg-[#1B3B6F]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Personal Entries */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
            My Recent Entries
          </h3>
          <button
            onClick={() => onNavigate('daily_log')}
            className="text-xs font-medium text-[#1B3B6F] hover:underline cursor-pointer"
          >
            Go to Daily Log
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
              <tr>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Activity</th>
                <th className="px-4 py-3 font-medium text-right">Hours</th>
                <th className="px-6 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {myLogsForCategory.slice(0, 8).map((l) => {
                const lInfo = getDateLockInfo(l.entryDate, editWindowDays);
                return (
                  <tr key={l.id}>
                    <td className="px-6 py-3 font-mono text-xs tabular-nums">{l.entryDate}</td>
                    <td className="px-4 py-3 text-xs text-[#4A5769]">{l.categoryName}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0F1B2D]">{l.title}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-right tabular-nums">{l.hours.toFixed(1)}h</td>
                    <td className="px-6 py-3 text-xs">
                      <span className="inline-flex items-center gap-1 text-[#6D7A8C]">
                        {lInfo.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 text-[#15803D]" />}
                        {lInfo.isLocked ? 'Locked' : lInfo.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {myLogsForCategory.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-sm text-[#6D7A8C]">
                    No entries logged in {formatMonthLabel(selectedMonth)}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
