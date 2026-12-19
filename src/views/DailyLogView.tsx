import React, { useMemo, useState } from 'react';
import { Lock, Unlock, Pencil, Trash2, CheckCircle2, AlertCircle, BookOpen, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  formatReadableDate,
  formatShortDate,
  getDateLockInfo,
  getOpenDateOptions,
  getTodayDateStr,
} from '../lib/dates';
import { FIELD_LIMITS, WorkLog } from '../types';

export function DailyLogView() {
  const { profile, effectiveFacultyMemberId, effectiveDepartmentId, isMainAdmin, effectiveRole } = useAuth();
  const {
    categories,
    kpis,
    departments,
    facultyMembers,
    workLogs,
    settings,
    saveWorkLog,
    deleteWorkLog,
  } = useData();

  const editWindowDays = settings.editWindowDays ?? 2;
  const openDates = useMemo(() => getOpenDateOptions(editWindowDays), [editWindowDays]);

  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [kpiId, setKpiId] = useState('');
  const [hours, setHours] = useState('2');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Lecture fields
  const [lectureCourseCode, setLectureCourseCode] = useState('');
  const [lectureSubject, setLectureSubject] = useState('');
  const [lectureBatch, setLectureBatch] = useState('');
  const [lectureMode, setLectureMode] = useState('In-Person');
  const [lectureStudents, setLectureStudents] = useState('');

  // Admin fields
  const [adminReference, setAdminReference] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const effectiveCategory = categories.find((c) => c.id === categoryId) || categories[0];
  const lockInfo = getDateLockInfo(selectedDate, editWindowDays);
  const canEditSelectedDate = !lockInfo.isLocked || (isMainAdmin && effectiveRole === 'admin');

  const activeFacultyRecord =
    facultyMembers.find((f) => f.id === effectiveFacultyMemberId) ||
    facultyMembers.find((f) => f.departmentId === effectiveDepartmentId) ||
    null;

  const targetFacultyMemberId = activeFacultyRecord?.id || effectiveFacultyMemberId || profile?.uid || '';
  const targetFacultyName = activeFacultyRecord?.name || profile?.displayName || 'Faculty Member';
  const targetDepartmentId = activeFacultyRecord?.departmentId || effectiveDepartmentId || departments[0]?.id || '';

  const myLogs = useMemo(() => {
    if (isMainAdmin && effectiveRole === 'admin') {
      return workLogs;
    }
    return workLogs.filter(
      (l) => l.facultyMemberId === targetFacultyMemberId || l.ownerUid === profile?.uid
    );
  }, [workLogs, targetFacultyMemberId, profile?.uid, isMainAdmin, effectiveRole]);

  const logsForSelectedDate = useMemo(
    () => myLogs.filter((l) => l.entryDate === selectedDate),
    [myLogs, selectedDate]
  );

  const totalHoursOnDate = useMemo(
    () => logsForSelectedDate.reduce((sum, l) => sum + l.hours, 0),
    [logsForSelectedDate]
  );

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setHours('2');
    setKpiId('');
    setLectureCourseCode('');
    setLectureSubject('');
    setLectureBatch('');
    setLectureMode('In-Person');
    setLectureStudents('');
    setAdminReference('');
  }

  function startEdit(log: WorkLog) {
    setSelectedDate(log.entryDate);
    setEditingId(log.id);
    setCategoryId(log.categoryId);
    setKpiId(log.kpiId || '');
    setHours(String(log.hours));
    setTitle(log.title);
    setDescription(log.description || '');
    setLectureCourseCode(log.lectureCourseCode || '');
    setLectureSubject(log.lectureSubject || '');
    setLectureBatch(log.lectureBatch || '');
    setLectureMode(log.lectureMode || 'In-Person');
    setLectureStudents(log.lectureStudents ? String(log.lectureStudents) : '');
    setAdminReference(log.adminReference || '');
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!effectiveCategory) {
      setFeedback({ type: 'err', text: 'Ask the Main Admin to configure workload categories first.' });
      return;
    }
    if (!targetDepartmentId) {
      setFeedback({ type: 'err', text: 'Your account is not assigned to a department yet. Contact the Main Admin.' });
      return;
    }
    if (!canEditSelectedDate) {
      setFeedback({ type: 'err', text: `Entries older than ${editWindowDays} days are locked.` });
      return;
    }
    if (title.trim().length < 3) {
      setFeedback({ type: 'err', text: 'Enter a clear task title (at least 3 characters).' });
      return;
    }
    const parsedHours = Number(hours);
    if (!Number.isFinite(parsedHours) || parsedHours < 0.25 || parsedHours > 16) {
      setFeedback({ type: 'err', text: 'Hours must be between 0.25 and 16.' });
      return;
    }

    setSaving(true);
    try {
      await saveWorkLog({
        id: editingId || undefined,
        facultyMemberId: targetFacultyMemberId,
        facultyName: targetFacultyName,
        departmentId: targetDepartmentId,
        categoryId: effectiveCategory.id,
        categoryName: effectiveCategory.name,
        kpiId,
        entryDate: selectedDate,
        hours: parsedHours,
        title,
        description,
        semester: settings.currentSemester,
        session: settings.currentSession,
        lectureCourseCode: effectiveCategory.requiresLectureDetails ? lectureCourseCode : '',
        lectureSubject: effectiveCategory.requiresLectureDetails ? lectureSubject : '',
        lectureBatch: effectiveCategory.requiresLectureDetails ? lectureBatch : '',
        lectureMode: effectiveCategory.requiresLectureDetails ? lectureMode : '',
        lectureStudents: effectiveCategory.requiresLectureDetails ? Number(lectureStudents || 0) : 0,
        adminReference: effectiveCategory.requiresAdminDetails ? adminReference : '',
      });
      setFeedback({
        type: 'ok',
        text: editingId ? 'Activity entry updated.' : `Logged ${parsedHours}h for ${formatShortDate(selectedDate)}.`,
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save entry.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(log: WorkLog) {
    const lLock = getDateLockInfo(log.entryDate, editWindowDays);
    if (lLock.isLocked && !(isMainAdmin && effectiveRole === 'admin')) return;
    try {
      await deleteWorkLog(log.id);
      if (editingId === log.id) resetForm();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Could not delete entry.' });
    }
  }

  if (categories.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center">
        <h2 className="font-display text-lg font-semibold text-[#0F1B2D] mb-2">
          No workload categories configured
        </h2>
        <p className="text-sm text-[#4A5769] max-w-md mx-auto">
          The Main Admin needs to set up departments and workload categories (or load sample institution data) before daily tasks can be logged.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Date Strip & 2-Day Edit Policy */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F1B2D]">
              Select Reporting Date
            </h2>
            <p className="text-xs text-[#4A5769] mt-0.5">
              Faculty may record or edit lectures, research, and administrative work up to {editWindowDays} days after the date. Older dates lock automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {openDates.map((opt) => {
              const active = selectedDate === opt.dateStr;
              return (
                <button
                  key={opt.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(opt.dateStr);
                    setEditingId(null);
                    setFeedback(null);
                  }}
                  className={`px-3.5 py-2 rounded-md text-left border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1B3B6F] border-[#1B3B6F] text-white'
                      : 'bg-white border-[#E2E6EC] text-[#0F1B2D] hover:bg-[#F6F7F9]'
                  }`}
                >
                  <div className="text-xs font-semibold leading-tight">{opt.title}</div>
                  <div className={`text-[11px] font-mono tabular-nums ${active ? 'text-slate-200' : 'text-[#6D7A8C]'}`}>
                    {opt.subtitle}
                  </div>
                </button>
              );
            })}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  setEditingId(null);
                  setFeedback(null);
                }
              }}
              aria-label="Pick any past date"
              className="px-3 py-2 border border-[#E2E6EC] rounded-md text-xs font-mono text-[#0F1B2D] bg-white h-[46px]"
            />
          </div>
        </div>

        {/* Selected date status line */}
        <div className="mt-4 pt-4 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {lockInfo.isLocked ? (
              <Lock className="w-4 h-4 text-[#B91C1C]" />
            ) : (
              <Unlock className="w-4 h-4 text-[#15803D]" />
            )}
            <span className="font-semibold text-[#0F1B2D]">{formatReadableDate(selectedDate)}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className={lockInfo.isLocked ? 'text-[#B91C1C] font-medium' : 'text-[#15803D] font-medium'}>
              {lockInfo.label}
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="text-[#4A5769]">{lockInfo.detail}</span>
          </div>
          <div className="font-mono text-[#0F1B2D] tabular-nums">
            {totalHoursOnDate.toFixed(1)} hrs logged on this date
          </div>
        </div>
      </div>

      {/* Main Split: Form + Entries for Selected Date */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Entry Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#0F1B2D]">
                {editingId ? 'Edit Activity Entry' : 'Record Daily Activity'}
              </h3>
              <p className="text-xs text-[#6D7A8C] mt-0.5">
                {targetFacultyName} · {settings.currentSemester} · {settings.currentSession}
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-[#4A5769] hover:text-[#0F1B2D] cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          {!canEditSelectedDate && (
            <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md flex items-start gap-3 text-sm text-[#991B1B]">
              <Lock className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">This date is locked</div>
                <div className="text-xs mt-0.5">
                  Entries can only be submitted or modified within {editWindowDays} days of the activity date. Select an open date above to log new work.
                </div>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3.5 rounded-md border flex items-center gap-2.5 text-sm ${
                feedback.type === 'ok'
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-medium text-[#4A5769] mb-2">
              Activity Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categories.map((cat) => {
                const active = (effectiveCategory?.id || '') === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!canEditSelectedDate}
                    onClick={() => setCategoryId(cat.id)}
                    className={`px-3 py-2.5 rounded-md border text-left text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'border-[#1B3B6F] bg-[#1B3B6F]/8 text-[#0F1B2D]'
                        : 'border-[#E2E6EC] bg-white text-[#4A5769] hover:bg-[#F6F7F9]'
                    }`}
                  >
                    <span className="truncate block">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-3">
              <label htmlFor="log-title" className="block text-xs font-medium text-[#4A5769] mb-1.5">
                Task / Activity Title
              </label>
              <input
                id="log-title"
                type="text"
                required
                disabled={!canEditSelectedDate}
                maxLength={FIELD_LIMITS.title}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  effectiveCategory?.requiresLectureDetails
                    ? 'e.g. Distributed Systems Lecture — Consensus'
                    : effectiveCategory?.requiresAdminDetails
                    ? 'e.g. Curriculum Committee Review Meeting'
                    : 'e.g. Manuscript Revision & Experiment Analysis'
                }
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm text-[#0F1B2D] disabled:bg-[#F6F7F9]"
              />
            </div>

            <div>
              <label htmlFor="log-hours" className="block text-xs font-medium text-[#4A5769] mb-1.5">
                Hours Spent
              </label>
              <input
                id="log-hours"
                type="number"
                step="0.25"
                min="0.25"
                max="16"
                required
                disabled={!canEditSelectedDate}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums text-[#0F1B2D] disabled:bg-[#F6F7F9]"
              />
            </div>
          </div>

          {/* Conditional Lecture Details */}
          {effectiveCategory?.requiresLectureDetails && (
            <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-md space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1B2D]">
                <BookOpen className="w-4 h-4 text-[#1B3B6F]" />
                <span>Lecture Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="lec-code" className="block text-[11px] font-medium text-[#4A5769] mb-1">
                    Course Code
                  </label>
                  <input
                    id="lec-code"
                    type="text"
                    disabled={!canEditSelectedDate}
                    maxLength={FIELD_LIMITS.courseCode}
                    value={lectureCourseCode}
                    onChange={(e) => setLectureCourseCode(e.target.value)}
                    placeholder="e.g. CS-402"
                    className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-mono text-[#0F1B2D]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="lec-subject" className="block text-[11px] font-medium text-[#4A5769] mb-1">
                    Subject / Topic Covered
                  </label>
                  <input
                    id="lec-subject"
                    type="text"
                    disabled={!canEditSelectedDate}
                    maxLength={FIELD_LIMITS.subject}
                    value={lectureSubject}
                    onChange={(e) => setLectureSubject(e.target.value)}
                    placeholder="e.g. Raft Leader Election & Fault Tolerance"
                    className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs text-[#0F1B2D]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="lec-batch" className="block text-[11px] font-medium text-[#4A5769] mb-1">
                    Batch / Section
                  </label>
                  <input
                    id="lec-batch"
                    type="text"
                    disabled={!canEditSelectedDate}
                    maxLength={FIELD_LIMITS.batch}
                    value={lectureBatch}
                    onChange={(e) => setLectureBatch(e.target.value)}
                    placeholder="e.g. BTech Sem 7 - A"
                    className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs text-[#0F1B2D]"
                  />
                </div>
                <div>
                  <label htmlFor="lec-mode" className="block text-[11px] font-medium text-[#4A5769] mb-1">
                    Delivery Mode
                  </label>
                  <select
                    id="lec-mode"
                    disabled={!canEditSelectedDate}
                    value={lectureMode}
                    onChange={(e) => setLectureMode(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs text-[#0F1B2D]"
                  >
                    <option value="In-Person">In-Person</option>
                    <option value="Lab">Lab</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="lec-students" className="block text-[11px] font-medium text-[#4A5769] mb-1">
                    Students Attended
                  </label>
                  <input
                    id="lec-students"
                    type="number"
                    min="0"
                    max="2000"
                    disabled={!canEditSelectedDate}
                    value={lectureStudents}
                    onChange={(e) => setLectureStudents(e.target.value)}
                    placeholder="e.g. 58"
                    className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs font-mono tabular-nums text-[#0F1B2D]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Conditional Admin Duty Details */}
          {effectiveCategory?.requiresAdminDetails && (
            <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-md space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1B2D]">
                <Briefcase className="w-4 h-4 text-[#475569]" />
                <span>Administrative Duty Details</span>
              </div>
              <label htmlFor="admin-ref" className="block text-[11px] font-medium text-[#4A5769]">
                Committee, Office, or Audit Reference
              </label>
              <input
                id="admin-ref"
                type="text"
                disabled={!canEditSelectedDate}
                maxLength={FIELD_LIMITS.adminRef}
                value={adminReference}
                onChange={(e) => setAdminReference(e.target.value)}
                placeholder="e.g. Examination Cell, Accreditation Board, NAAC Criterion 4"
                className="w-full px-3 py-2 bg-white border border-[#E2E6EC] rounded-md text-xs text-[#0F1B2D]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="log-kpi" className="block text-xs font-medium text-[#4A5769] mb-1.5">
                Linked KPI (Optional)
              </label>
              <select
                id="log-kpi"
                disabled={!canEditSelectedDate}
                value={kpiId}
                onChange={(e) => setKpiId(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm text-[#0F1B2D] bg-white disabled:bg-[#F6F7F9]"
              >
                <option value="">Auto-map by category</option>
                {kpis.filter((k) => k.active).map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} ({k.weight}% weight)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="log-desc" className="block text-xs font-medium text-[#4A5769] mb-1.5">
              Summary Notes / Outcomes
            </label>
            <textarea
              id="log-desc"
              rows={3}
              disabled={!canEditSelectedDate}
              maxLength={FIELD_LIMITS.logDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Document key outcomes, deliverables, or follow-up items..."
              className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm text-[#0F1B2D] disabled:bg-[#F6F7F9]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-sm font-medium text-[#4A5769] hover:text-[#0F1B2D] cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={!canEditSelectedDate || saving}
              className="px-5 py-2.5 bg-[#1B3B6F] hover:bg-[#142D56] text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Submit Entry'}
            </button>
          </div>
        </form>

        {/* Entries Logged on Selected Date */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              Entries for {formatShortDate(selectedDate)}
            </h3>
            <span className="font-mono text-xs text-[#6D7A8C] tabular-nums">
              {logsForSelectedDate.length} items · {totalHoursOnDate.toFixed(1)}h
            </span>
          </div>

          {logsForSelectedDate.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#6D7A8C] border border-dashed border-[#CBD5E1] rounded-md">
              No activities logged on this date yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EC]">
              {logsForSelectedDate.map((log) => {
                const entryLock = getDateLockInfo(log.entryDate, editWindowDays);
                const editable =
                  (!entryLock.isLocked && log.status !== 'approved') ||
                  (isMainAdmin && effectiveRole === 'admin');
                return (
                  <div key={log.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F1B2D] truncate">
                          {log.title}
                        </div>
                        <div className="text-xs text-[#6D7A8C] mt-0.5">
                          {log.categoryName}
                          {isMainAdmin && effectiveRole === 'admin' ? ` · ${log.facultyName}` : ''}
                          {log.lectureCourseCode ? ` · ${log.lectureCourseCode}` : ''}
                          {log.lectureStudents ? ` · ${log.lectureStudents} students` : ''}
                          {log.adminReference ? ` · ${log.adminReference}` : ''}
                        </div>
                      </div>
                      <div className="font-mono text-sm font-semibold text-[#0F1B2D] tabular-nums shrink-0">
                        {log.hours.toFixed(1)}h
                      </div>
                    </div>

                    {log.reviewerRemarks && (
                      <div className="mt-2 text-xs text-[#4A5769] bg-[#F6F7F9] px-3 py-2 rounded-md">
                        Reviewer note: {log.reviewerRemarks}
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span
                        className={
                          log.status === 'approved'
                            ? 'text-[#15803D] font-medium'
                            : log.status === 'needs_revision'
                            ? 'text-[#B91C1C] font-medium'
                            : 'text-[#6D7A8C]'
                        }
                      >
                        {log.status === 'approved'
                          ? 'Approved'
                          : log.status === 'needs_revision'
                          ? 'Needs revision'
                          : 'Submitted'}
                      </span>

                      {editable ? (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => startEdit(log)}
                            className="inline-flex items-center gap-1 text-[#1B3B6F] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(log)}
                            className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#6D7A8C]">
                          <Lock className="w-3 h-3" />
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full Recent Log History Table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
            Recent Log History
          </h3>
          <span className="font-mono text-xs text-[#6D7A8C] tabular-nums">
            Showing latest {Math.min(myLogs.length, 25)} of {myLogs.length}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
              <tr>
                <th className="px-6 py-3 font-medium">Date</th>
                {isMainAdmin && effectiveRole === 'admin' && <th className="px-4 py-3 font-medium">Faculty</th>}
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Activity / Details</th>
                <th className="px-4 py-3 font-medium text-right">Hours</th>
                <th className="px-4 py-3 font-medium">Lock Window</th>
                <th className="px-6 py-3 font-medium">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {myLogs.slice(0, 25).map((log) => {
                const lInfo = getDateLockInfo(log.entryDate, editWindowDays);
                const editable =
                  (!lInfo.isLocked && log.status !== 'approved') ||
                  (isMainAdmin && effectiveRole === 'admin');
                return (
                  <tr key={log.id} className="hover:bg-[#F6F7F9]/70 transition-colors">
                    <td className="px-6 py-3 font-mono text-xs text-[#0F1B2D] whitespace-nowrap tabular-nums">
                      {log.entryDate}
                    </td>
                    {isMainAdmin && effectiveRole === 'admin' && (
                      <td className="px-4 py-3 text-xs text-[#0F1B2D] whitespace-nowrap">
                        {log.facultyName}
                      </td>
                    )}
                    <td className="px-4 py-3 text-xs text-[#4A5769] whitespace-nowrap">
                      {log.categoryName}
                    </td>
                    <td className="px-4 py-3 max-w-sm">
                      <div className="text-xs font-medium text-[#0F1B2D] truncate">
                        {log.title}
                      </div>
                      {(log.lectureCourseCode || log.adminReference) && (
                        <div className="text-[11px] text-[#6D7A8C] truncate">
                          {log.lectureCourseCode
                            ? `${log.lectureCourseCode} · ${log.lectureBatch || ''} · ${log.lectureStudents || 0} students`
                            : log.adminReference}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F1B2D] text-right tabular-nums whitespace-nowrap">
                      {log.hours.toFixed(1)}h
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {editable ? (
                        <button
                          type="button"
                          onClick={() => startEdit(log)}
                          className="text-[#15803D] hover:underline font-medium cursor-pointer"
                        >
                          {lInfo.isLocked ? 'Admin edit' : `${lInfo.label} · Edit`}
                        </button>
                      ) : (
                        <span className="text-[#6D7A8C] inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Locked
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          log.status === 'approved'
                            ? 'text-[#15803D]'
                            : log.status === 'needs_revision'
                            ? 'text-[#B91C1C]'
                            : 'text-[#6D7A8C]'
                        }
                      >
                        {log.status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {myLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-[#6D7A8C]">
                    No entries recorded yet. Submit your first daily task above.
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
