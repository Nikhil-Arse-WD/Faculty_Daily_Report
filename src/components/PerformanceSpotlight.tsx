import { Award } from 'lucide-react';
import { FacultyPerformanceRow } from '../types';

interface PerformanceSpotlightProps {
  title: string;
  periodLabel: string;
  performer: FacultyPerformanceRow | null;
  departmentContext?: string;
  onInspect?: (performer: FacultyPerformanceRow) => void;
}

export function PerformanceSpotlight({
  title,
  periodLabel,
  performer,
  departmentContext,
  onInspect,
}: PerformanceSpotlightProps) {
  return (
    <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#A66E14] mb-1 truncate">
            {title}
          </div>
          <div className="text-xs text-[#6D7A8C] truncate">
            {periodLabel}
            {departmentContext ? ` · ${departmentContext}` : ''}
          </div>
        </div>
        <Award className="w-5 h-5 text-[#A66E14] shrink-0" />
      </div>

      {performer ? (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div>
            <button
              onClick={() => onInspect?.(performer)}
              className={`font-display text-lg font-semibold text-[#0F1B2D] text-left leading-snug ${
                onInspect ? 'hover:text-[#1B3B6F] cursor-pointer' : 'cursor-default'
              }`}
            >
              {performer.facultyName}
            </button>
            <div className="text-xs text-[#4A5769] mt-0.5 truncate">
              {performer.departmentName} · {performer.designation}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E2E6EC]">
            <div>
              <div className="text-[11px] text-[#6D7A8C]">KPI Score</div>
              <div className="font-mono text-base font-semibold text-[#0F1B2D] tabular-nums">
                {performer.score.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6D7A8C]">Hours</div>
              <div className="font-mono text-base font-semibold text-[#0F1B2D] tabular-nums">
                {performer.totalHours.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6D7A8C]">Lectures</div>
              <div className="font-mono text-base font-semibold text-[#0F1B2D] tabular-nums">
                {performer.lectureCount}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="py-4 text-sm text-[#6D7A8C]">
          No logged activity recorded for this period yet.
        </div>
      )}
    </div>
  );
}
