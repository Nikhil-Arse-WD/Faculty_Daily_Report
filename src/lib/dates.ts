import { Timestamp } from 'firebase/firestore';

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateStr(): string {
  return formatLocalDate(new Date());
}

export function getCurrentMonthKey(): string {
  return getTodayDateStr().slice(0, 7);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function dateStrToTimestamp(dateStr: string): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcNoon = Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  return Timestamp.fromMillis(utcNoon);
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return formatLocalDate(dt);
}

export function daysAgoFromToday(dateStr: string): number {
  const today = parseLocalDate(getTodayDateStr());
  const target = parseLocalDate(dateStr);
  const diffMs = today.getTime() - target.getTime();
  return Math.round(diffMs / 86_400_000);
}

export interface DateLockInfo {
  daysAgo: number;
  isFuture: boolean;
  isLocked: boolean;
  isOpen: boolean;
  label: string;
  detail: string;
}

export function getDateLockInfo(dateStr: string, editWindowDays = 2): DateLockInfo {
  const daysAgo = daysAgoFromToday(dateStr);
  if (daysAgo < 0) {
    return {
      daysAgo,
      isFuture: true,
      isLocked: true,
      isOpen: false,
      label: 'Future date',
      detail: 'Daily entries can only be logged for today or the previous 2 days.',
    };
  }
  if (daysAgo === 0) {
    return {
      daysAgo,
      isFuture: false,
      isLocked: false,
      isOpen: true,
      label: 'Open today',
      detail: `Editable for ${editWindowDays} more days.`,
    };
  }
  if (daysAgo < editWindowDays) {
    const remaining = editWindowDays - daysAgo;
    return {
      daysAgo,
      isFuture: false,
      isLocked: false,
      isOpen: true,
      label: `${remaining} day left`,
      detail: `Editable until ${formatReadableDate(addDays(dateStr, editWindowDays))}.`,
    };
  }
  if (daysAgo === editWindowDays) {
    return {
      daysAgo,
      isFuture: false,
      isLocked: false,
      isOpen: true,
      label: 'Final day',
      detail: 'This entry locks automatically after today.',
    };
  }
  return {
    daysAgo,
    isFuture: false,
    isLocked: true,
    isOpen: false,
    label: 'Locked',
    detail: `Entries older than ${editWindowDays} days are read-only.`,
  };
}

export function formatReadableDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function getRecentMonthKeys(count = 6): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    result.push(`${y}-${m}`);
  }
  return result;
}

export function getOpenDateOptions(editWindowDays = 2): { dateStr: string; title: string; subtitle: string }[] {
  const today = getTodayDateStr();
  const options = [];
  for (let i = 0; i <= editWindowDays; i++) {
    const dateStr = addDays(today, -i);
    const title = i === 0 ? 'Today' : i === 1 ? 'Yesterday' : `${i} days ago`;
    options.push({
      dateStr,
      title,
      subtitle: formatShortDate(dateStr),
    });
  }
  return options;
}

export function roundHours(n: number): number {
  return Math.round(n * 100) / 100;
}
