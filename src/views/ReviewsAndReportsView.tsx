import { useMemo, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  Save,
  CheckCircle2,
  AlertCircle,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatMonthLabel, getCurrentMonthKey, getRecentMonthKeys } from '../lib/dates';
import { exportReportToExcel, exportReportToPDF } from '../lib/exports';
import { computeFacultyPerformance, filterLogsByPeriod } from '../lib/metrics';
import { FacultyPerformanceRow, PeriodType, WorkLog, WorkLogStatus } from '../types';
import { FacultyDetailModal } from '../components/FacultyDetailModal';

type TabId = 'summary' | 'review_queue' | 'archived';

export function ReviewsAndReportsView() {
  const { profile, effectiveRole, effectiveDepartmentId } = useAuth();
  const {
    departments,
    facultyMembers,
    categories,
    kpis,
    workLogs,
    monthlyReports,
    settings,
    reviewWorkLog,
    saveMonthlyReport,
  } = useData();

  const monthOptions = useMemo(() => getRecentMonthKeys(6), []);
  const [tab, setTab] = useState<TabId>('summary');
  const [periodType, setPeriodType] = useState<PeriodType>('month');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [selectedSemester, setSelectedSemester] = useState(settings.currentSemester);
  const [selectedSession, setSelectedSession] = useState(settings.currentSession);
  const [selectedDeptId, setSelectedDeptId] = useState(
    effectiveRole === 'admin' ? 'all' : effectiveDepartmentId
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [inspectedRow, setInspectedRow] = useState<FacultyPerformanceRow | null>(null);

  // Review state
  const [reviewFilterStatus, setReviewFilterStatus] = useState<'all' | WorkLogStatus>('submitted');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  const effectiveDeptScope = effectiveRole === 'admin' ? selectedDeptId : effectiveDepartmentId;
  const activeDeptObj = departments.find((d) => d.id === effectiveDeptScope);
  const deptScopeLabel =
    effectiveDeptScope === 'all' ? 'All Departments' : activeDeptObj?.name || 'Department';

  const periodKey =
    periodType === 'month'
      ? selectedMonth
      : periodType === 'semester'
      ? selectedSemester
      : selectedSession;

  const periodLabel = periodType === 'month' ? formatMonthLabel(periodKey) : periodKey;

  const scopedLogs = useMemo(
    () => filterLogsByPeriod(workLogs, periodType, periodKey, effectiveDeptScope),
    [workLogs, periodType, periodKey, effectiveDeptScope]
  );

  const reportRows = useMemo(
    () =>
      computeFacultyPerformance({
        logs: workLogs,
        faculty: facultyMembers,
        departments,
        categories,
        kpis,
        periodType,
        periodKey,
        departmentId: effectiveDeptScope,
      }),
    [workLogs, facultyMembers, departments, categories, kpis, periodType, periodKey, effectiveDeptScope]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reportRows;
    return reportRows.filter(
      (r) =>
        r.facultyName.toLowerCase().includes(q) ||
        r.departmentName.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q)
    );
  }, [reportRows, searchQuery]);

  const queueLogs = useMemo(
    () =>
      scopedLogs.filter((l) =>
        reviewFilterStatus === 'all' ? true : l.status === reviewFilterStatus
      ),
    [scopedLogs, reviewFilterStatus]
  );

  const totals = useMemo(() => {
    const teaching = reportRows.reduce((s, r) => s + r.teachingHours, 0);
    const research = reportRows.reduce((s, r) => s + r.researchHours, 0);
    const admin = reportRows.reduce((s, r) => s + r.adminHours, 0);
    const other = reportRows.reduce((s, r) => s + r.otherHours, 0);
    return {
      teaching: Math.round(teaching * 10) / 10,
      research: Math.round(research * 10) / 10,
      admin: Math.round(admin * 10) / 10,
      other: Math.round(other * 10) / 10,
      total: Math.round((teaching + research + admin + other) * 10) / 10,
    };
  }, [reportRows]);

  function handleExportPDF() {
    exportReportToPDF({
      institutionName: settings.institutionName,
      departmentName: deptScopeLabel,
      periodType,
      periodKey,
      rows: filteredRows,
      logs: scopedLogs,
      generatedByName: profile?.displayName || 'Reviewer',
    });
    setNotice({ type: 'ok', text: `PDF report exported for ${deptScopeLabel} (${periodLabel}).` });
  }

  function handleExportExcel() {
    exportReportToExcel({
      institutionName: settings.institutionName,
      departmentName: deptScopeLabel,
      periodType,
      periodKey,
      rows: filteredRows,
      logs: scopedLogs,
      generatedByName: profile?.displayName || 'Reviewer',
    });
    setNotice({ type: 'ok', text: `Excel workbook exported for ${deptScopeLabel} (${periodLabel}).` });
  }

  async function handleSaveSnapshot() {
    if (periodType !== 'month') {
      setNotice({ type: 'err', text: 'Switch period type to Month to archive a monthly workload snapshot.' });
      return;
    }
    const targetDeptId = effectiveDeptScope === 'all' ? 'all' : effectiveDeptScope;
    const best = reportRows.length > 0 && reportRows[0].totalHours > 0 ? reportRows[0] : null;
    setSavingSnapshot(true);
    setNotice(null);
    try {
      await saveMonthlyReport({
        departmentId: targetDeptId,
        departmentName: deptScopeLabel,
        monthKey: selectedMonth,
        semester: settings.currentSemester,
        session: settings.currentSession,
        totalFaculty: reportRows.length,
        totalHours: totals.total,
        teachingHours: totals.teaching,
        researchHours: totals.research,
        adminHours: totals.admin,
        otherHours: totals.other,
        topPerformerName: best?.facultyName || '',
        topPerformerScore: best?.score || 0,
        summaryNotes,
      });
      setSummaryNotes('');
      setNotice({ type: 'ok', text: `Saved monthly report snapshot for ${deptScopeLabel} — ${periodLabel}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save report snapshot.' });
    } finally {
      setSavingSnapshot(false);
    }
  }

  async function handleReview(log: WorkLog, status: WorkLogStatus) {
    setNotice(null);
    try {
      const remark = remarksMap[log.id] ?? log.reviewerRemarks ?? '';
      await reviewWorkLog(log.id, status, remark);
      setNotice({ type: 'ok', text: `Entry "${log.title}" marked ${status.replace('_', ' ')}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Review update failed.' });
    }
  }

  const archivedList = monthlyReports.filter((r) =>
    effectiveRole === 'admin' ? true : r.departmentId === effectiveDepartmentId
  );

  return (
    <div className="space-y-6">
      {/* Heading & Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F1B2D] tracking-tight">
            Workload Reports & Reviews
          </h2>
          <p className="text-sm text-[#4A5769] mt-0.5">
            {deptScopeLabel} · {periodLabel} · Automated aggregation of faculty hours and KPI scores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E2E6EC] hover:bg-[#F6F7F9] text-xs font-medium text-[#0F1B2D] rounded-md cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
            Export Excel (.xlsx)
          </button>
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1B3B6F] hover:bg-[#142D56] text-xs font-medium text-white rounded-md cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-md border flex items-center gap-2 text-sm ${
            notice.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Period Type</label>
          <div className="flex items-center gap-1 p-1 bg-[#F0F2F5] rounded-md">
            {(['month', 'semester', 'session'] as PeriodType[]).map((pt) => (
              <button
                key={pt}
                onClick={() => setPeriodType(pt)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize cursor-pointer whitespace-nowrap ${
                  periodType === pt ? 'bg-white text-[#0F1B2D] shadow-xs' : 'text-[#4A5769]'
                }`}
              >
                {pt}
              </button>
            ))}
          </div>
        </div>

        {periodType === 'month' && (
          <div>
            <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Month</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-medium text-[#0F1B2D]"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>
              ))}
            </select>
          </div>
        )}

        {periodType === 'semester' && (
          <div>
            <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Semester</label>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-medium text-[#0F1B2D]"
            >
              {settings.availableSemesters.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        )}

        {periodType === 'session' && (
          <div>
            <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Academic Session</label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-medium text-[#0F1B2D]"
            >
              {settings.availableSessions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        )}

        {effectiveRole === 'admin' && (
          <div>
            <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Department</label>
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-medium text-[#0F1B2D]"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-medium text-[#6D7A8C] mb-1">Search Faculty</label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#6D7A8C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, ID, or designation"
              className="w-full pl-9 pr-3 py-2 border border-[#E2E6EC] rounded-md text-xs text-[#0F1B2D]"
            />
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-6 border-b border-[#E2E6EC] text-sm">
        {[
          { id: 'summary' as TabId, label: `Faculty Reports (${filteredRows.length})` },
          { id: 'review_queue' as TabId, label: `Entry Review Queue (${scopedLogs.filter((l) => l.status === 'submitted').length})` },
          { id: 'archived' as TabId, label: `Archived Snapshots (${archivedList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`pb-3 font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'border-[#1B3B6F] text-[#0F1B2D]'
                : 'border-transparent text-[#6D7A8C] hover:text-[#0F1B2D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Faculty Summary Table */}
      {tab === 'summary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[11px] text-[#6D7A8C]">Total Hours</div>
              <div className="font-mono text-xl font-semibold text-[#0F1B2D] tabular-nums mt-0.5">{totals.total}h</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[11px] text-[#6D7A8C]">Teaching</div>
              <div className="font-mono text-xl font-semibold text-[#1B3B6F] tabular-nums mt-0.5">{totals.teaching}h</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[11px] text-[#6D7A8C]">Research</div>
              <div className="font-mono text-xl font-semibold text-[#0F766E] tabular-nums mt-0.5">{totals.research}h</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[11px] text-[#6D7A8C]">Administrative</div>
              <div className="font-mono text-xl font-semibold text-[#475569] tabular-nums mt-0.5">{totals.admin}h</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[11px] text-[#6D7A8C]">Custom</div>
              <div className="font-mono text-xl font-semibold text-[#6D4C9E] tabular-nums mt-0.5">{totals.other}h</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
                  <tr>
                    <th className="px-5 py-3 font-medium w-14">Rank</th>
                    <th className="px-4 py-3 font-medium">Faculty Member</th>
                    <th className="px-3 py-3 font-medium">Dept</th>
                    <th className="px-3 py-3 font-medium text-right">Teach</th>
                    <th className="px-3 py-3 font-medium text-right">Res</th>
                    <th className="px-3 py-3 font-medium text-right">Admin</th>
                    <th className="px-3 py-3 font-medium text-right">Other</th>
                    <th className="px-3 py-3 font-medium text-right">Total</th>
                    <th className="px-3 py-3 font-medium text-right">Lectures</th>
                    <th className="px-5 py-3 font-medium text-right">KPI Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC]">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.facultyMemberId}
                      onClick={() => setInspectedRow(row)}
                      className="hover:bg-[#F6F7F9] cursor-pointer"
                    >
                      <td className="px-5 py-3 font-mono text-xs text-[#6D7A8C] tabular-nums">#{row.rank}</td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-medium text-[#0F1B2D]">{row.facultyName}</div>
                        <div className="text-xs text-[#6D7A8C]">{row.designation}</div>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#4A5769]">{row.departmentCode}</td>
                      <td className="px-3 py-3 font-mono text-xs text-right tabular-nums">{row.teachingHours.toFixed(1)}</td>
                      <td className="px-3 py-3 font-mono text-xs text-right tabular-nums">{row.researchHours.toFixed(1)}</td>
                      <td className="px-3 py-3 font-mono text-xs text-right tabular-nums">{row.adminHours.toFixed(1)}</td>
                      <td className="px-3 py-3 font-mono text-xs text-right tabular-nums">{row.otherHours.toFixed(1)}</td>
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-right tabular-nums">{row.totalHours.toFixed(1)}</td>
                      <td className="px-3 py-3 font-mono text-xs text-right tabular-nums">{row.lectureCount}</td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-right tabular-nums text-[#1B3B6F]">
                        {row.score.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-6 py-10 text-center text-sm text-[#6D7A8C]">
                        No faculty records match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Save Monthly Report Snapshot */}
          {periodType === 'month' && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-[#4A5769] mb-1.5">
                  Archive Monthly Workload Snapshot ({deptScopeLabel} — {periodLabel})
                </label>
                <input
                  type="text"
                  value={summaryNotes}
                  onChange={(e) => setSummaryNotes(e.target.value)}
                  placeholder="Optional executive summary note for this monthly report..."
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
                />
              </div>
              <button
                onClick={() => void handleSaveSnapshot()}
                disabled={savingSnapshot}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F1B2D] hover:bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingSnapshot ? 'Saving...' : 'Save Snapshot'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Log Review Queue */}
      {tab === 'review_queue' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['submitted', 'approved', 'needs_revision', 'all'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setReviewFilterStatus(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border capitalize cursor-pointer ${
                  reviewFilterStatus === st
                    ? 'bg-[#1B3B6F] text-white border-[#1B3B6F]'
                    : 'bg-white text-[#4A5769] border-[#E2E6EC]'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
            {queueLogs.slice(0, 40).map((log) => (
              <div key={log.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-[#6D7A8C] mb-1">
                    {log.entryDate} · {log.facultyName} · {log.categoryName} ·{' '}
                    <span className="font-mono tabular-nums text-[#0F1B2D] font-medium">{log.hours}h</span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F1B2D]">{log.title}</div>
                  {log.description && (
                    <div className="text-xs text-[#4A5769] mt-1 leading-relaxed">{log.description}</div>
                  )}
                  {(log.lectureCourseCode || log.adminReference) && (
                    <div className="text-xs text-[#6D7A8C] mt-1">
                      {log.lectureCourseCode
                        ? `Lecture: ${log.lectureCourseCode} · ${log.lectureSubject || ''} · ${log.lectureBatch || ''} (${log.lectureStudents || 0} students)`
                        : `Admin Ref: ${log.adminReference}`}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <input
                    type="text"
                    placeholder="Reviewer remark..."
                    value={remarksMap[log.id] ?? log.reviewerRemarks ?? ''}
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [log.id]: e.target.value }))}
                    className="px-3 py-1.5 border border-[#E2E6EC] rounded-md text-xs w-full sm:w-52"
                  />
                  <button
                    onClick={() => void handleReview(log, 'approved')}
                    className="px-3 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-medium rounded-md cursor-pointer whitespace-nowrap"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => void handleReview(log, 'needs_revision')}
                    className="px-3 py-1.5 bg-white border border-[#E2E6EC] hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-medium rounded-md cursor-pointer whitespace-nowrap"
                  >
                    Request Revision
                  </button>
                </div>
              </div>
            ))}
            {queueLogs.length === 0 && (
              <div className="p-10 text-center text-sm text-[#6D7A8C]">
                No entries in this review status for {periodLabel}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Archived Monthly Snapshots */}
      {tab === 'archived' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
                <tr>
                  <th className="px-6 py-3 font-medium">Month</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium text-right">Faculty</th>
                  <th className="px-4 py-3 font-medium text-right">Total Hrs</th>
                  <th className="px-4 py-3 font-medium">Top Performer</th>
                  <th className="px-4 py-3 font-medium">Generated By</th>
                  <th className="px-6 py-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {archivedList.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-3 font-mono text-xs tabular-nums">{formatMonthLabel(r.monthKey)}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[#0F1B2D]">{r.departmentName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-right tabular-nums">{r.totalFaculty}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-right tabular-nums">{r.totalHours.toFixed(1)}h</td>
                    <td className="px-4 py-3 text-xs text-[#0F1B2D]">
                      {r.topPerformerName ? `${r.topPerformerName} (${(r.topPerformerScore || 0).toFixed(1)})` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6D7A8C]">{r.generatedByName}</td>
                    <td className="px-6 py-3 text-xs text-[#4A5769] max-w-xs truncate">{r.summaryNotes || '—'}</td>
                  </tr>
                ))}
                {archivedList.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-sm text-[#6D7A8C]">
                      No monthly snapshots archived yet. Use Save Snapshot on the Faculty Reports tab.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inspectedRow && (
        <FacultyDetailModal
          row={inspectedRow}
          logs={scopedLogs}
          periodLabel={periodLabel}
          onClose={() => setInspectedRow(null)}
          onExportPdf={() =>
            exportReportToPDF({
              institutionName: settings.institutionName,
              departmentName: inspectedRow.departmentName,
              periodType,
              periodKey,
              rows: [inspectedRow],
              logs: scopedLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
              generatedByName: profile?.displayName || 'Reviewer',
            })
          }
          onExportExcel={() =>
            exportReportToExcel({
              institutionName: settings.institutionName,
              departmentName: inspectedRow.departmentName,
              periodType,
              periodKey,
              rows: [inspectedRow],
              logs: scopedLogs.filter((l) => l.facultyMemberId === inspectedRow.facultyMemberId),
              generatedByName: profile?.displayName || 'Reviewer',
            })
          }
        />
      )}
    </div>
  );
}
