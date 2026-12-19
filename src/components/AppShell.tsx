import React, { useState } from 'react';
import {
  LayoutDashboard,
  ClipboardPenLine,
  Target,
  FileBarChart2,
  Settings2,
  LogOut,
  Menu,
  X,
  Plus,
  Eye,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { AppView, UserRole } from '../types';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onQuickLog?: () => void;
  headerControls?: React.ReactNode;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Main Admin',
  dept_head: 'Department Head',
  faculty: 'Faculty',
};

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  daily_log: 'Daily Task Log',
  goals_kpis: 'KPIs & Goals',
  reports: 'Reviews & Reports',
  admin: 'Administration',
};

export function AppShell({
  activeView,
  onNavigate,
  onQuickLog,
  headerControls,
  children,
}: AppShellProps) {
  const {
    profile,
    effectiveRole,
    effectiveDepartmentId,
    isMainAdmin,
    previewLens,
    setPreviewLens,
    signOut,
  } = useAuth();
  const { departments, facultyMembers, settings } = useData();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeDept = departments.find((d) => d.id === effectiveDepartmentId);

  const navItems: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }>; roles: UserRole[] }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'dept_head', 'faculty'] },
    { id: 'daily_log', label: 'Daily Log', icon: ClipboardPenLine, roles: ['admin', 'dept_head', 'faculty'] },
    { id: 'goals_kpis', label: 'KPIs & Goals', icon: Target, roles: ['admin', 'dept_head', 'faculty'] },
    { id: 'reports', label: 'Reports & Review', icon: FileBarChart2, roles: ['admin', 'dept_head'] },
    { id: 'admin', label: 'Administration', icon: Settings2, roles: ['admin'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(effectiveRole));

  function handleLensChange(value: string) {
    if (value === 'admin') {
      setPreviewLens(null);
      return;
    }
    if (value.startsWith('dept_head:')) {
      const deptId = value.replace('dept_head:', '');
      const head = facultyMembers.find((f) => f.departmentId === deptId && f.role === 'dept_head');
      setPreviewLens({
        role: 'dept_head',
        departmentId: deptId,
        facultyMemberId: head?.id || '',
      });
      if (activeView === 'admin') onNavigate('overview');
      return;
    }
    if (value.startsWith('faculty:')) {
      const facId = value.replace('faculty:', '');
      const member = facultyMembers.find((f) => f.id === facId);
      setPreviewLens({
        role: 'faculty',
        departmentId: member?.departmentId || '',
        facultyMemberId: facId,
      });
      if (activeView === 'reports' || activeView === 'admin') onNavigate('overview');
    }
  }

  const currentLensValue = !previewLens
    ? 'admin'
    : previewLens.role === 'dept_head'
    ? `dept_head:${previewLens.departmentId}`
    : `faculty:${previewLens.facultyMemberId}`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1B2D] text-slate-200 w-64 select-none">
      {/* Brand Zone */}
      <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="min-w-0">
          <div className="font-display text-lg font-bold tracking-tight text-white truncate">
            FacultyLedger
          </div>
          <div className="text-[11px] text-slate-400 truncate mt-0.5">
            {settings.institutionName}
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white/12 text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Admin Role Preview Switcher */}
      {isMainAdmin && departments.length > 0 && (
        <div className="px-4 py-3 border-t border-white/10">
          <label
            htmlFor="role-preview-select"
            className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 mb-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Role View</span>
          </label>
          <select
            id="role-preview-select"
            value={currentLensValue}
            onChange={(e) => handleLensChange(e.target.value)}
            className="w-full bg-[#182840] border border-white/15 rounded-md px-2.5 py-2 text-xs text-white focus:outline-none focus:border-slate-400"
          >
            <option value="admin">Main Admin (All Depts)</option>
            <optgroup label="Department Head Views">
              {departments.map((d) => (
                <option key={d.id} value={`dept_head:${d.id}`}>
                  Head · {d.code} ({d.name.slice(0, 18)})
                </option>
              ))}
            </optgroup>
            <optgroup label="Faculty Views">
              {facultyMembers.slice(0, 12).map((f) => (
                <option key={f.id} value={`faculty:${f.id}`}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      )}

      {/* User Footer */}
      <div className="px-4 py-4 border-t border-white/10">
        <div className="flex items-center gap-3 mb-3">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/20"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#1B3B6F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {(profile?.displayName || 'U').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-white truncate">
              {profile?.displayName}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {ROLE_LABELS[effectiveRole]}
              {activeDept ? ` · ${activeDept.code}` : ''}
            </div>
          </div>
        </div>
        <button
          onClick={() => void signOut()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 rounded-md transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F1B2D]/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E6EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#0F1B2D] hover:bg-[#F0F2F5] rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6D7A8C] whitespace-nowrap hidden sm:inline">
                {ROLE_LABELS[effectiveRole]}
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-[#0F1B2D] text-base sm:text-lg truncate">
                {VIEW_TITLES[activeView]}
              </h1>
              {previewLens && (
                <span className="text-xs text-[#A66E14] font-medium whitespace-nowrap ml-2 hidden md:inline">
                  Previewing {ROLE_LABELS[previewLens.role]}
                  {activeDept ? ` (${activeDept.code})` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerControls}
            {onQuickLog && (
              <button
                onClick={onQuickLog}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1B3B6F] hover:bg-[#142D56] text-white text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Log Activity</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
