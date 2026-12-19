import { X, FileDown, FileSpreadsheet } from 'lucide-react';
import { FacultyPerformanceRow, WorkLog } from '../types';
import { formatShortDate } from '../lib/dates';

interface FacultyDetailModalProps {
  row: FacultyPerformanceRow;
  logs: WorkLog[];
  periodLabel: string;
  onClose: () => void;
  onExportPdf?: () => void;
  onExportExcel?: () => void;
}

export function FacultyDetailModal({
  row,
  logs,
  periodLabel,
  onClose,
  onExportPdf,
  onExportExcel,
}: FacultyDetailModalProps) {
  const memberLogs = logs
    .filter((l) => l.facultyMemberId === row.facultyMemberId)
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
    .slice(0, 20);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#0F1B2D]/45" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#E2E6EC] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2E6EC] flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="min-w-0">
            <div className="text-xs text-[#6D7A8C] mb-1">
              {row.departmentName} · Rank #{row.rank} · {periodLabel}
            </div>
            <h2 className="font-display text-xl font-semibold text-[#0F1B2D] truncate">
              {row.facultyName}
            </h2>
            <div className="text-xs text-[#4A5769] mt-0.5 truncate">
              {row.designation}
              {row.employeeId ? ` · ${row.employeeId}` : ''}
              {row.email ? ` · ${row.email}` : ''}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6D7A8C] hover:text-[#0F1B2D] hover:bg-[#F0F2F5] rounded-md cursor-pointer shrink-0"
            aria-label="Close faculty details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 flex-1">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-[#E2E6EC]">
            <div>
              <div className="text-xs text-[#6D7A8C]">Weighted KPI</div>
              <div className="font-mono text-2xl font-semibold text-[#1B3B6F] tabular-nums mt-0.5">
                {row.score.toFixed(1)}
              </div>
              <div className="text-[11px] text-[#6D7A8C]">out of 100</div>
            </div>
            <div>
              <div className="text-xs text-[#6D7A8C]">Total Hours</div>
              <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-0.5">
                {row.totalHours.toFixed(1)}
              </div>
              <div className="text-[11px] text-[#6D7A8C] tabular-nums">
                {row.totalLogs} logged entries
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6D7A8C]">Lectures</div>
              <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-0.5">
                {row.lectureCount}
              </div>
              <div className="text-[11px] text-[#6D7A8C] tabular-nums">
                {row.studentsReached} students
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6D7A8C]">Active Days</div>
              <div className="font-mono text-2xl font-semibold text-[#0F1B2D] tabular-nums mt-0.5">
                {row.activeDays}
              </div>
              <div className="text-[11px] text-[#6D7A8C] tabular-nums">
                {row.approvedLogs}/{row.totalLogs} approved
              </div>
            </div>
          </div>

          {/* Workload Split */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0F1B2D] mb-3">
              Workload Distribution
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 bg-[#F6F7F9] rounded-md">
                <div className="text-xs text-[#4A5769]">Teaching</div>
                <div className="font-mono font-semibold text-[#1B3B6F] tabular-nums mt-0.5">
                  {row.teachingHours.toFixed(1)} hrs
                </div>
              </div>
              <div className="p-3 bg-[#F6F7F9] rounded-md">
                <div className="text-xs text-[#4A5769]">Research</div>
                <div className="font-mono font-semibold text-[#0F766E] tabular-nums mt-0.5">
                  {row.researchHours.toFixed(1)} hrs
                </div>
              </div>
              <div className="p-3 bg-[#F6F7F9] rounded-md">
                <div className="text-xs text-[#4A5769]">Administrative</div>
                <div className="font-mono font-semibold text-[#475569] tabular-nums mt-0.5">
                  {row.adminHours.toFixed(1)} hrs
                </div>
              </div>
              <div className="p-3 bg-[#F6F7F9] rounded-md">
                <div className="text-xs text-[#4A5769]">Custom</div>
                <div className="font-mono font-semibold text-[#6D4C9E] tabular-nums mt-0.5">
                  {row.otherHours.toFixed(1)} hrs
                </div>
              </div>
            </div>
          </div>

          {/* Weighted KPI Breakdown */}
          {row.kpiBreakdown.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0F1B2D] mb-3">
                KPI Formula Breakdown
              </h3>
              <div className="border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
                {row.kpiBreakdown.map((item) => (
                  <div key={item.kpiId} className="px-4 py-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="font-medium text-[#0F1B2D]">{item.name}</span>
                      <span className="font-mono text-xs text-[#4A5769] tabular-nums shrink-0">
                        {item.actual} / {item.target} {item.unit} · {item.weight}% wt
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-[#E2E6EC] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B3B6F] rounded-full"
                          style={{ width: `${Math.min(100, item.attainmentPct)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-medium text-[#0F1B2D] tabular-nums w-16 text-right">
                        +{item.weightedPoints.toFixed(1)} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Activity Entries */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#0F1B2D] mb-3">
              Logged Activities ({memberLogs.length})
            </h3>
            {memberLogs.length === 0 ? (
              <div className="text-sm text-[#6D7A8C] py-6 text-center border border-[#E2E6EC] rounded-lg">
                No entries recorded in this period.
              </div>
            ) : (
              <div className="border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
                {memberLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F1B2D] truncate">
                          {log.title}
                        </div>
                        <div className="text-xs text-[#6D7A8C] mt-0.5">
                          {formatShortDate(log.entryDate)} · {log.categoryName}
                          {log.lectureCourseCode ? ` · ${log.lectureCourseCode} (${log.lectureStudents || 0} students)` : ''}
                          {log.adminReference ? ` · ${log.adminReference}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-semibold text-[#0F1B2D] tabular-nums">
                          {log.hours.toFixed(1)}h
                        </div>
                        <div className={`text-[11px] capitalize ${
                          log.status === 'approved'
                            ? 'text-[#15803D]'
                            : log.status === 'needs_revision'
                            ? 'text-[#B91C1C]'
                            : 'text-[#6D7A8C]'
                        }`}>
                          {log.status.replace('_', ' ')}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        {(onExportPdf || onExportExcel) && (
          <div className="px-6 py-4 border-t border-[#E2E6EC] bg-[#F6F7F9] flex items-center justify-end gap-3 sticky bottom-0">
            {onExportExcel && (
              <button
                onClick={onExportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E2E6EC] text-[#0F1B2D] hover:bg-[#F0F2F5] rounded-md cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
                Export Excel
              </button>
            )}
            {onExportPdf && (
              <button
                onClick={onExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1B3B6F] text-white hover:bg-[#142D56] rounded-md cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Export PDF
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
