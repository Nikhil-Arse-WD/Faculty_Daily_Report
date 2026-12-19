import React, { useMemo, useState } from 'react';
import { Plus, Trash2, CheckCircle2, Pencil } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getCurrentMonthKey } from '../lib/dates';
import { Goal, GoalScope, GoalStatus, KpiDefinition, KpiUnit, PeriodType } from '../types';

export function GoalsKpisView() {
  const { effectiveRole, effectiveDepartmentId, effectiveFacultyMemberId, isMainAdmin } = useAuth();
  const {
    kpis,
    goals,
    categories,
    departments,
    facultyMembers,
    settings,
    saveKpi,
    deleteKpi,
    saveGoal,
    deleteGoal,
  } = useData();

  const canManageKpis = isMainAdmin && effectiveRole === 'admin';
  const canManageDeptGoals = effectiveRole === 'admin' || effectiveRole === 'dept_head';

  // Goal Form State
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalScope, setGoalScope] = useState<GoalScope>(canManageDeptGoals ? 'department' : 'faculty');
  const [goalDeptId, setGoalDeptId] = useState(effectiveDepartmentId || departments[0]?.id || '');
  const [goalFacId, setGoalFacId] = useState(effectiveFacultyMemberId || '');
  const [goalKpiId, setGoalKpiId] = useState('');
  const [goalTarget, setGoalTarget] = useState('40');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalPeriodType, setGoalPeriodType] = useState<PeriodType>('month');
  const [goalPeriodKey, setGoalPeriodKey] = useState(getCurrentMonthKey());
  const [goalStatus, setGoalStatus] = useState<GoalStatus>('active');

  // KPI Form State
  const [kpiFormOpen, setKpiFormOpen] = useState(false);
  const [editingKpiId, setEditingKpiId] = useState<string | null>(null);
  const [kpiName, setKpiName] = useState('');
  const [kpiDesc, setKpiDesc] = useState('');
  const [kpiCatId, setKpiCatId] = useState('all');
  const [kpiUnit, setKpiUnit] = useState<KpiUnit>('hours');
  const [kpiTarget, setKpiTarget] = useState('20');
  const [kpiWeight, setKpiWeight] = useState('15');
  const [kpiActive, setKpiActive] = useState(true);

  const [notice, setNotice] = useState<string | null>(null);

  const visibleGoals = useMemo(() => {
    if (effectiveRole === 'admin') return goals;
    return goals.filter((g) => {
      if (g.departmentId !== effectiveDepartmentId) return false;
      if (effectiveRole === 'faculty') {
        return g.scope === 'department' || g.facultyMemberId === effectiveFacultyMemberId;
      }
      return true;
    });
  }, [goals, effectiveRole, effectiveDepartmentId, effectiveFacultyMemberId]);

  const totalWeight = kpis.filter((k) => k.active).reduce((s, k) => s + k.weight, 0);

  function openNewGoal() {
    setEditingGoalId(null);
    setGoalTitle('');
    setGoalDesc('');
    setGoalScope(canManageDeptGoals ? 'department' : 'faculty');
    setGoalDeptId(effectiveDepartmentId || departments[0]?.id || '');
    setGoalFacId(effectiveFacultyMemberId || '');
    setGoalKpiId(kpis[0]?.id || '');
    setGoalTarget('40');
    setGoalCurrent('0');
    setGoalPeriodType('month');
    setGoalPeriodKey(getCurrentMonthKey());
    setGoalStatus('active');
    setGoalFormOpen(true);
  }

  function editGoal(g: Goal) {
    setEditingGoalId(g.id);
    setGoalTitle(g.title);
    setGoalDesc(g.description || '');
    setGoalScope(g.scope);
    setGoalDeptId(g.departmentId);
    setGoalFacId(g.facultyMemberId || '');
    setGoalKpiId(g.kpiId || '');
    setGoalTarget(String(g.targetValue));
    setGoalCurrent(String(g.currentValue));
    setGoalPeriodType(g.periodType);
    setGoalPeriodKey(g.periodKey);
    setGoalStatus(g.status);
    setGoalFormOpen(true);
  }

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalDeptId) return;
    await saveGoal({
      id: editingGoalId || undefined,
      title: goalTitle,
      description: goalDesc,
      scope: canManageDeptGoals ? goalScope : 'faculty',
      departmentId: effectiveRole === 'admin' ? goalDeptId : effectiveDepartmentId,
      facultyMemberId: goalScope === 'faculty' ? (canManageDeptGoals ? goalFacId : effectiveFacultyMemberId) : '',
      kpiId: goalKpiId,
      targetValue: Number(goalTarget),
      currentValue: Number(goalCurrent),
      periodType: goalPeriodType,
      periodKey:
        goalPeriodType === 'semester'
          ? settings.currentSemester
          : goalPeriodType === 'session'
          ? settings.currentSession
          : goalPeriodKey,
      status: goalStatus,
    });
    setGoalFormOpen(false);
    setNotice(editingGoalId ? 'Goal updated.' : 'Goal created.');
  }

  function openNewKpi() {
    setEditingKpiId(null);
    setKpiName('');
    setKpiDesc('');
    setKpiCatId('all');
    setKpiUnit('hours');
    setKpiTarget('20');
    setKpiWeight('15');
    setKpiActive(true);
    setKpiFormOpen(true);
  }

  function editKpi(k: KpiDefinition) {
    setEditingKpiId(k.id);
    setKpiName(k.name);
    setKpiDesc(k.description || '');
    setKpiCatId(k.categoryId);
    setKpiUnit(k.unit);
    setKpiTarget(String(k.monthlyTarget));
    setKpiWeight(String(k.weight));
    setKpiActive(k.active);
    setKpiFormOpen(true);
  }

  async function handleSaveKpi(e: React.FormEvent) {
    e.preventDefault();
    await saveKpi({
      id: editingKpiId || undefined,
      name: kpiName,
      description: kpiDesc,
      categoryId: kpiCatId,
      unit: kpiUnit,
      monthlyTarget: Number(kpiTarget),
      weight: Number(kpiWeight),
      active: kpiActive,
    });
    setKpiFormOpen(false);
    setNotice(editingKpiId ? 'KPI metric updated.' : 'Custom KPI created.');
  }

  const deptLookup = new Map(departments.map((d) => [d.id, d]));
  const catLookup = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F1B2D] tracking-tight">
            Custom KPIs & Goal Tracking
          </h2>
          <p className="text-sm text-[#4A5769] mt-0.5">
            Evaluation scores are normalized automatically across active KPI weights (total active weight: <span className="font-mono tabular-nums">{totalWeight}%</span>).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManageKpis && (
            <button
              onClick={openNewKpi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E2E6EC] hover:bg-[#F6F7F9] text-xs font-medium text-[#0F1B2D] rounded-md cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New KPI
            </button>
          )}
          <button
            onClick={openNewGoal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1B3B6F] hover:bg-[#142D56] text-xs font-medium text-white rounded-md cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Goal
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-md text-sm text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Weighted KPI Matrix */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
            Institutional KPI Formula
          </h3>
          <span className="font-mono text-xs text-[#6D7A8C] tabular-nums">
            {kpis.filter((k) => k.active).length} active KPIs · {totalWeight}% weight sum
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
              <tr>
                <th className="px-6 py-3 font-medium">KPI Metric</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium text-right">Monthly Target</th>
                <th className="px-4 py-3 font-medium text-right">Weight</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {canManageKpis && <th className="px-6 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {kpis.map((k) => (
                <tr key={k.id} className="hover:bg-[#F6F7F9]/60">
                  <td className="px-6 py-3.5">
                    <div className="font-medium text-[#0F1B2D]">{k.name}</div>
                    {k.description && <div className="text-xs text-[#6D7A8C] mt-0.5">{k.description}</div>}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#4A5769]">
                    {k.categoryId === 'all' ? 'All Categories' : catLookup.get(k.categoryId)?.name || 'Mapped'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-right tabular-nums text-[#0F1B2D]">
                    {k.monthlyTarget} {k.unit}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs font-semibold text-right tabular-nums text-[#1B3B6F]">
                    {k.weight}%
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <span className={k.active ? 'text-[#15803D]' : 'text-[#6D7A8C]'}>
                      {k.active ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  {canManageKpis && (
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <button onClick={() => editKpi(k)} className="text-xs text-[#1B3B6F] hover:underline mr-3 cursor-pointer">
                        Edit
                      </button>
                      <button onClick={() => void deleteKpi(k.id)} className="text-xs text-[#B91C1C] hover:underline cursor-pointer">
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {kpis.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-sm text-[#6D7A8C]">
                    No custom KPIs configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline KPI Modal */}
      {kpiFormOpen && canManageKpis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1B2D]/45">
          <form
            onSubmit={(e) => void handleSaveKpi(e)}
            className="bg-white border border-[#E2E6EC] rounded-lg max-w-lg w-full p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#0F1B2D]">
              {editingKpiId ? 'Edit KPI Definition' : 'Create Custom KPI'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">KPI Name</label>
              <input
                type="text"
                required
                value={kpiName}
                onChange={(e) => setKpiName(e.target.value)}
                placeholder="e.g. Grant Writing Hours"
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Description</label>
              <input
                type="text"
                value={kpiDesc}
                onChange={(e) => setKpiDesc(e.target.value)}
                placeholder="Short measurement note"
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Category</label>
                <select
                  value={kpiCatId}
                  onChange={(e) => setKpiCatId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Unit</label>
                <select
                  value={kpiUnit}
                  onChange={(e) => setKpiUnit(e.target.value as KpiUnit)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                >
                  <option value="hours">Hours</option>
                  <option value="lectures">Lectures</option>
                  <option value="students">Students Reached</option>
                  <option value="days">Active Log Days</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Monthly Target</label>
                <input
                  type="number"
                  min="1"
                  max="5000"
                  required
                  value={kpiTarget}
                  onChange={(e) => setKpiTarget(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Weight (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={kpiWeight}
                  onChange={(e) => setKpiWeight(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#4A5769]">
              <input
                type="checkbox"
                checked={kpiActive}
                onChange={(e) => setKpiActive(e.target.checked)}
              />
              Include in active weighted evaluation score
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setKpiFormOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#4A5769] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Save KPI
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Goals Grid */}
      <div className="space-y-4">
        <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
          Goals & Milestones ({visibleGoals.length})
        </h3>
        {visibleGoals.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-center text-sm text-[#6D7A8C]">
            No goals tracked yet. Create a goal to start measuring progress.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleGoals.map((g) => {
              const pct = Math.min(100, Math.round((g.currentValue / g.targetValue) * 100));
              const dept = deptLookup.get(g.departmentId);
              const statusColor =
                g.status === 'achieved'
                  ? 'text-[#15803D]'
                  : g.status === 'at_risk'
                  ? 'text-[#D97706]'
                  : 'text-[#1B3B6F]';
              return (
                <div key={g.id} className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div className="text-xs text-[#6D7A8C]">
                        {dept?.code || 'DEPT'} · {g.scope === 'department' ? 'Department goal' : 'Faculty goal'} · {g.periodKey}
                      </div>
                      <span className={`text-xs font-medium capitalize ${statusColor}`}>
                        {g.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#0F1B2D]">
                      {g.title}
                    </h4>
                    {g.description && (
                      <p className="text-xs text-[#4A5769] mt-1 leading-relaxed">
                        {g.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#4A5769]">
                        {g.currentValue} / {g.targetValue}
                      </span>
                      <span className="font-semibold text-[#0F1B2D]">{pct}%</span>
                    </div>
                    <div className="h-2 bg-[#E2E6EC] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          g.status === 'achieved'
                            ? 'bg-[#15803D]'
                            : g.status === 'at_risk'
                            ? 'bg-[#D97706]'
                            : 'bg-[#1B3B6F]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        onClick={() => editGoal(g)}
                        className="inline-flex items-center gap-1 text-xs text-[#1B3B6F] hover:underline cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Update
                      </button>
                      {(canManageDeptGoals || g.scope === 'faculty') && (
                        <button
                          onClick={() => void deleteGoal(g.id)}
                          className="inline-flex items-center gap-1 text-xs text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Goal Modal */}
      {goalFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F1B2D]/45">
          <form
            onSubmit={(e) => void handleSaveGoal(e)}
            className="bg-white border border-[#E2E6EC] rounded-lg max-w-lg w-full p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#0F1B2D]">
              {editingGoalId ? 'Update Goal' : 'Create Goal'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Goal Title</label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. Deliver 45 Lab & Lecture Hours"
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Description</label>
              <textarea
                rows={2}
                value={goalDesc}
                onChange={(e) => setGoalDesc(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {canManageDeptGoals && (
                <div>
                  <label className="block text-xs font-medium text-[#4A5769] mb-1">Scope</label>
                  <select
                    value={goalScope}
                    onChange={(e) => setGoalScope(e.target.value as GoalScope)}
                    className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                  >
                    <option value="department">Department Goal</option>
                    <option value="faculty">Individual Faculty Goal</option>
                  </select>
                </div>
              )}
              {effectiveRole === 'admin' && (
                <div>
                  <label className="block text-xs font-medium text-[#4A5769] mb-1">Department</label>
                  <select
                    value={goalDeptId}
                    onChange={(e) => setGoalDeptId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {canManageDeptGoals && goalScope === 'faculty' && (
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Assign Faculty</label>
                <select
                  value={goalFacId}
                  onChange={(e) => setGoalFacId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                >
                  <option value="">Select faculty member</option>
                  {facultyMembers
                    .filter((f) => f.departmentId === (effectiveRole === 'admin' ? goalDeptId : effectiveDepartmentId))
                    .map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Current</label>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  required
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Target</label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  required
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Status</label>
                <select
                  value={goalStatus}
                  onChange={(e) => setGoalStatus(e.target.value as GoalStatus)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                >
                  <option value="active">Active</option>
                  <option value="achieved">Achieved</option>
                  <option value="at_risk">At Risk</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Period Type</label>
                <select
                  value={goalPeriodType}
                  onChange={(e) => setGoalPeriodType(e.target.value as PeriodType)}
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white"
                >
                  <option value="month">Month</option>
                  <option value="semester">Semester ({settings.currentSemester})</option>
                  <option value="session">Session ({settings.currentSession})</option>
                </select>
              </div>
              {goalPeriodType === 'month' && (
                <div>
                  <label className="block text-xs font-medium text-[#4A5769] mb-1">Month (YYYY-MM)</label>
                  <input
                    type="month"
                    value={goalPeriodKey}
                    onChange={(e) => setGoalPeriodKey(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGoalFormOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#4A5769] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Save Goal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
