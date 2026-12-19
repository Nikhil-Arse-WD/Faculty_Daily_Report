import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider, useData } from './context/DataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { AppShell } from './components/AppShell';
import { OverviewDashboard } from './views/OverviewDashboard';
import { DailyLogView } from './views/DailyLogView';
import { GoalsKpisView } from './views/GoalsKpisView';
import { ReviewsAndReportsView } from './views/ReviewsAndReportsView';
import { AdminConsoleView } from './views/AdminConsoleView';
import { AppView } from './types';

function Workspace() {
  const { authReady, firebaseUser, profile, effectiveRole } = useAuth();
  const { loading } = useData();
  const [activeView, setActiveView] = useState<AppView>('overview');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <div className="text-sm text-[#4A5769] font-medium">Loading FacultyLedger...</div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <SignInView />;
  }

  const safeView: AppView =
    activeView === 'admin' && effectiveRole !== 'admin'
      ? 'overview'
      : activeView === 'reports' && effectiveRole === 'faculty'
      ? 'overview'
      : activeView;

  return (
    <AppShell
      activeView={safeView}
      onNavigate={setActiveView}
      onQuickLog={safeView !== 'daily_log' ? () => setActiveView('daily_log') : undefined}
    >
      {loading && safeView === 'overview' ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-8 bg-[#E2E6EC] rounded w-64" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 bg-white border border-[#E2E6EC] rounded-lg" />
            ))}
          </div>
          <div className="h-72 bg-white border border-[#E2E6EC] rounded-lg" />
        </div>
      ) : (
        <>
          {safeView === 'overview' && <OverviewDashboard onNavigate={setActiveView} />}
          {safeView === 'daily_log' && <DailyLogView />}
          {safeView === 'goals_kpis' && <GoalsKpisView />}
          {safeView === 'reports' && <ReviewsAndReportsView />}
          {safeView === 'admin' && <AdminConsoleView />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <Workspace />
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
