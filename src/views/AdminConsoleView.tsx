import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, AlertCircle, Database } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Department, FacultyMember, FacultyRole, WorkCategory } from '../types';

type AdminTab = 'departments' | 'faculty' | 'categories' | 'calendar';

export function AdminConsoleView() {
  const { isMainAdmin } = useAuth();
  const {
    departments,
    facultyMembers,
    categories,
    settings,
    seeding,
    loadSampleData,
    saveDepartment,
    deleteDepartment,
    saveFacultyMember,
    deleteFacultyMember,
    saveCategory,
    deleteCategory,
    saveSettings,
  } = useData();

  const [tab, setTab] = useState<AdminTab>('departments');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Department form
  const [deptId, setDeptId] = useState<string | undefined>();
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptHeadName, setDeptHeadName] = useState('');
  const [deptHeadEmail, setDeptHeadEmail] = useState('');

  // Faculty form
  const [facId, setFacId] = useState<string | undefined>();
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facEmpId, setFacEmpId] = useState('');
  const [facDesig, setFacDesig] = useState('Assistant Professor');
  const [facDeptId, setFacDeptId] = useState(departments[0]?.id || '');
  const [facRole, setFacRole] = useState<FacultyRole>('faculty');

  // Category form
  const [catId, setCatId] = useState<string | undefined>();
  const [catName, setCatName] = useState('');
  const [catCode, setCatCode] = useState('');
  const [catColor, setCatColor] = useState('#6D4C9E');
  const [catDesc, setCatDesc] = useState('');
  const [catReqLecture, setCatReqLecture] = useState(false);
  const [catReqAdmin, setCatReqAdmin] = useState(false);

  // Calendar Settings
  const [instName, setInstName] = useState(settings.institutionName);
  const [currSession, setCurrSession] = useState(settings.currentSession);
  const [currSemester, setCurrSemester] = useState(settings.currentSemester);
  const [sessionsStr, setSessionsStr] = useState(settings.availableSessions.join(', '));
  const [semestersStr, setSemestersStr] = useState(settings.availableSemesters.join(', '));
  const [editWindow, setEditWindow] = useState(String(settings.editWindowDays ?? 2));

  useEffect(() => {
    setInstName(settings.institutionName);
    setCurrSession(settings.currentSession);
    setCurrSemester(settings.currentSemester);
    setSessionsStr(settings.availableSessions.join(', '));
    setSemestersStr(settings.availableSemesters.join(', '));
    setEditWindow(String(settings.editWindowDays ?? 2));
  }, [settings]);

  if (!isMainAdmin) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center text-sm text-[#4A5769]">
        Administration is restricted to the Main Administrator account.
      </div>
    );
  }

  function editDept(d: Department) {
    setDeptId(d.id);
    setDeptName(d.name);
    setDeptCode(d.code);
    setDeptDesc(d.description || '');
    setDeptHeadName(d.headName || '');
    setDeptHeadEmail(d.headEmail || '');
  }

  function resetDeptForm() {
    setDeptId(undefined);
    setDeptName('');
    setDeptCode('');
    setDeptDesc('');
    setDeptHeadName('');
    setDeptHeadEmail('');
  }

  async function handleSaveDept(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await saveDepartment({
        id: deptId,
        name: deptName,
        code: deptCode,
        description: deptDesc,
        headName: deptHeadName,
        headEmail: deptHeadEmail,
      });
      setNotice({ type: 'ok', text: deptId ? 'Department updated.' : 'Department created.' });
      resetDeptForm();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save department.' });
    }
  }

  function editFac(f: FacultyMember) {
    setFacId(f.id);
    setFacName(f.name);
    setFacEmail(f.email);
    setFacEmpId(f.employeeId);
    setFacDesig(f.designation);
    setFacDeptId(f.departmentId);
    setFacRole(f.role);
  }

  function resetFacForm() {
    setFacId(undefined);
    setFacName('');
    setFacEmail('');
    setFacEmpId('');
    setFacDesig('Assistant Professor');
    setFacDeptId(departments[0]?.id || '');
    setFacRole('faculty');
  }

  async function handleSaveFac(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const chosenDept = facDeptId || departments[0]?.id;
    if (!chosenDept) {
      setNotice({ type: 'err', text: 'Create a department before adding faculty.' });
      return;
    }
    try {
      await saveFacultyMember({
        id: facId,
        name: facName,
        email: facEmail,
        employeeId: facEmpId,
        designation: facDesig,
        departmentId: chosenDept,
        role: facRole,
        active: true,
      });
      setNotice({
        type: 'ok',
        text: facRole === 'dept_head'
          ? `${facName} assigned as Department Head. Their Google sign-in will receive Department Head permissions automatically.`
          : facId
          ? 'Faculty record updated.'
          : 'Faculty member added.',
      });
      resetFacForm();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save faculty member.' });
    }
  }

  function editCat(c: WorkCategory) {
    setCatId(c.id);
    setCatName(c.name);
    setCatCode(c.code);
    setCatColor(c.color);
    setCatDesc(c.description || '');
    setCatReqLecture(c.requiresLectureDetails);
    setCatReqAdmin(c.requiresAdminDetails);
  }

  function resetCatForm() {
    setCatId(undefined);
    setCatName('');
    setCatCode('');
    setCatColor('#6D4C9E');
    setCatDesc('');
    setCatReqLecture(false);
    setCatReqAdmin(false);
  }

  async function handleSaveCat(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await saveCategory({
        id: catId,
        name: catName,
        code: catCode || catName.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        color: catColor,
        isSystem: categories.find((c) => c.id === catId)?.isSystem ?? false,
        requiresLectureDetails: catReqLecture,
        requiresAdminDetails: catReqAdmin,
        description: catDesc,
      });
      setNotice({ type: 'ok', text: catId ? 'Category updated.' : 'Custom category created.' });
      resetCatForm();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save category.' });
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await saveSettings({
        institutionName: instName,
        currentSession: currSession,
        currentSemester: currSemester,
        availableSessions: sessionsStr.split(',').map((s) => s.trim()).filter(Boolean),
        availableSemesters: semestersStr.split(',').map((s) => s.trim()).filter(Boolean),
        editWindowDays: Number(editWindow),
        seeded: settings.seeded,
      });
      setNotice({ type: 'ok', text: 'Academic calendar settings saved.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save settings.' });
    }
  }

  const deptLookup = new Map(departments.map((d) => [d.id, d]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F1B2D] tracking-tight">
            Institutional Administration
          </h2>
          <p className="text-sm text-[#4A5769] mt-0.5">
            Create departments, assign department heads, manage faculty, and configure custom categories.
          </p>
        </div>

        {departments.length === 0 && (
          <button
            onClick={() => void loadSampleData()}
            disabled={seeding}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Loading...' : 'Load Sample Institution Data'}
          </button>
        )}
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-md border flex items-center gap-2 text-sm ${
            notice.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[#E2E6EC] text-sm overflow-x-auto">
        {[
          { id: 'departments' as AdminTab, label: `Departments & Heads (${departments.length})` },
          { id: 'faculty' as AdminTab, label: `Faculty Roster (${facultyMembers.length})` },
          { id: 'categories' as AdminTab, label: `Categories (${categories.length})` },
          { id: 'calendar' as AdminTab, label: 'Academic Settings' },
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

      {/* Tab 1: Departments & Assigning Heads */}
      {tab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleSaveDept(e)} className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              {deptId ? 'Edit Department' : 'Create Department'}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Computer Science"
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Code</label>
                <input
                  type="text"
                  required
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                  placeholder="CSE"
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono uppercase"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Description</label>
              <input
                type="text"
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
                placeholder="Core academic focus"
                className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Assigned Head Name</label>
                <input
                  type="text"
                  value={deptHeadName}
                  onChange={(e) => setDeptHeadName(e.target.value)}
                  placeholder="Dr. Ananya Rao"
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Head Google Email</label>
                <input
                  type="email"
                  value={deptHeadEmail}
                  onChange={(e) => setDeptHeadEmail(e.target.value)}
                  placeholder="hod@institution.edu"
                  className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {deptId && (
                <button type="button" onClick={resetDeptForm} className="px-3 py-2 text-xs text-[#4A5769] cursor-pointer">
                  Cancel
                </button>
              )}
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                {deptId ? 'Save Changes' : 'Create Department'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
            {departments.map((d) => (
              <div key={d.id} className="p-5 flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#6D7A8C]">{d.code}</div>
                  <div className="font-display text-base font-semibold text-[#0F1B2D] mt-0.5">{d.name}</div>
                  {d.description && <div className="text-xs text-[#4A5769] mt-1">{d.description}</div>}
                  <div className="text-xs text-[#1B3B6F] mt-2 font-medium">
                    Department Head: {d.headName || 'Unassigned'}{d.headEmail ? ` (${d.headEmail})` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button onClick={() => editDept(d)} className="text-xs text-[#1B3B6F] hover:underline cursor-pointer">Edit</button>
                  <button onClick={() => void deleteDepartment(d.id)} className="text-xs text-[#B91C1C] hover:underline cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {departments.length === 0 && (
              <div className="p-10 text-center text-sm text-[#6D7A8C]">No departments created yet.</div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Faculty & Dept Head Assignment */}
      {tab === 'faculty' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleSaveFac(e)} className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              {facId ? 'Edit Faculty / Role' : 'Add Faculty or Dept. Head'}
            </h3>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Full Name</label>
              <input type="text" required value={facName} onChange={(e) => setFacName(e.target.value)} placeholder="Dr. Priya Menon" className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Google Email</label>
              <input type="email" required value={facEmail} onChange={(e) => setFacEmail(e.target.value)} placeholder="priya@institution.edu" className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Employee ID</label>
              <input type="text" required value={facEmpId} onChange={(e) => setFacEmpId(e.target.value)} placeholder="EMP-104" className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Designation</label>
              <input type="text" required value={facDesig} onChange={(e) => setFacDesig(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Department</label>
              <select required value={facDeptId || departments[0]?.id || ''} onChange={(e) => setFacDeptId(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Role</label>
              <select value={facRole} onChange={(e) => setFacRole(e.target.value as FacultyRole)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm bg-white">
                <option value="faculty">Faculty Member</option>
                <option value="dept_head">Department Head (Reviewer)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {facId && (
                <button type="button" onClick={resetFacForm} className="px-3 py-2 text-xs text-[#4A5769] cursor-pointer">Cancel</button>
              )}
              <button type="submit" className="px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer">
                {facId ? 'Save Changes' : 'Add Member'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F6F7F9] text-left text-xs text-[#4A5769] border-b border-[#E2E6EC]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Faculty</th>
                    <th className="px-4 py-3 font-medium">Dept</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC]">
                  {facultyMembers.map((f) => (
                    <tr key={f.id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#0F1B2D] text-sm">{f.name}</div>
                        <div className="text-xs text-[#6D7A8C]">{f.employeeId} · {f.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A5769]">{deptLookup.get(f.departmentId)?.code || '—'}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className={f.role === 'dept_head' ? 'text-[#A66E14] font-semibold' : 'text-[#4A5769]'}>
                          {f.role === 'dept_head' ? 'Department Head' : 'Faculty'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button onClick={() => editFac(f)} className="text-xs text-[#1B3B6F] hover:underline mr-3 cursor-pointer">Edit</button>
                        <button onClick={() => void deleteFacultyMember(f.id)} className="text-xs text-[#B91C1C] hover:underline cursor-pointer">Remove</button>
                      </td>
                    </tr>
                  ))}
                  {facultyMembers.length === 0 && (
                    <tr><td colSpan={4} className="px-6 py-10 text-center text-sm text-[#6D7A8C]">No faculty members added yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Custom Workload Categories */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleSaveCat(e)} className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0F1B2D]">
              {catId ? 'Edit Category' : 'Add Custom Category'}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Category Name</label>
                <input type="text" required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Industry Outreach" className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5769] mb-1">Color</label>
                <input type="color" value={catColor} onChange={(e) => setCatColor(e.target.value)} className="w-full h-[38px] border border-[#E2E6EC] rounded-md p-1 bg-white" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Code</label>
              <input type="text" value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="outreach" className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Description</label>
              <input type="text" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
            </div>
            <div className="space-y-2 text-xs text-[#4A5769]">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={catReqLecture} onChange={(e) => setCatReqLecture(e.target.checked)} />
                Show lecture details form (course code, batch, students)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={catReqAdmin} onChange={(e) => setCatReqAdmin(e.target.checked)} />
                Show administrative duty reference field
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {catId && <button type="button" onClick={resetCatForm} className="px-3 py-2 text-xs text-[#4A5769] cursor-pointer">Cancel</button>}
              <button type="submit" className="px-4 py-2 bg-[#1B3B6F] text-white text-xs font-medium rounded-md cursor-pointer">
                {catId ? 'Save Category' : 'Add Category'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg divide-y divide-[#E2E6EC]">
            {categories.map((c) => (
              <div key={c.id} className="p-5 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="font-display text-sm font-semibold text-[#0F1B2D]">{c.name}</span>
                    <span className="text-[11px] text-[#6D7A8C] font-mono">{c.isSystem ? 'Core' : 'Custom'}</span>
                  </div>
                  {c.description && <div className="text-xs text-[#4A5769] mt-1">{c.description}</div>}
                  <div className="text-[11px] text-[#6D7A8C] mt-1.5">
                    {c.requiresLectureDetails ? 'Lecture details enabled' : c.requiresAdminDetails ? 'Admin reference enabled' : 'Standard hours logging'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button onClick={() => editCat(c)} className="text-xs text-[#1B3B6F] hover:underline cursor-pointer">Edit</button>
                  {!c.isSystem && (
                    <button onClick={() => void deleteCategory(c.id)} className="text-xs text-[#B91C1C] hover:underline cursor-pointer">Delete</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Academic Calendar */}
      {tab === 'calendar' && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="max-w-xl bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#0F1B2D]">Academic Calendar & Lock Policy</h3>
          <div>
            <label className="block text-xs font-medium text-[#4A5769] mb-1">Institution Name</label>
            <input type="text" required value={instName} onChange={(e) => setInstName(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Active Session</label>
              <input type="text" required value={currSession} onChange={(e) => setCurrSession(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A5769] mb-1">Active Semester</label>
              <input type="text" required value={currSemester} onChange={(e) => setCurrSemester(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A5769] mb-1">Available Sessions (comma-separated)</label>
            <input type="text" value={sessionsStr} onChange={(e) => setSessionsStr(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A5769] mb-1">Available Semesters (comma-separated)</label>
            <input type="text" value={semestersStr} onChange={(e) => setSemestersStr(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A5769] mb-1">Faculty Edit Lock Window (days after activity date)</label>
            <input type="number" min="0" max="30" required value={editWindow} onChange={(e) => setEditWindow(e.target.value)} className="w-full px-3 py-2 border border-[#E2E6EC] rounded-md text-sm font-mono tabular-nums" />
          </div>
          <div className="pt-2">
            <button type="submit" className="px-5 py-2 bg-[#1B3B6F] text-white text-sm font-medium rounded-md cursor-pointer">
              Save Settings
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
