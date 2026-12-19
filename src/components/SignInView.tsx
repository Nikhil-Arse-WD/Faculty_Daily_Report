import { ArrowRight, ShieldCheck, BarChart3, Clock, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function SignInView() {
  const { signInWithGoogle, authError } = useAuth();

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F6F7F9]">
      {/* Left Architectural Image Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 overflow-hidden bg-[#0F1B2D]">
        <img
          src="/src/assets/images/campus_atrium_login_1797668810212.jpg"
          alt="Modern university academic atrium bathed in morning daylight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F1B2D]/90 via-[#0F1B2D]/35 to-[#0F1B2D]/15" />

        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div>
            <span className="font-display text-xl font-bold tracking-tight">FacultyLedger</span>
          </div>

          <div className="max-w-xl">
            <p className="text-sm text-slate-200 mb-3 tracking-wide">
              Institutional Academic Operations
            </p>
            <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-tight tracking-tight text-balance mb-6">
              Clear visibility into teaching, research, and faculty performance.
            </h1>
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/20 text-sm">
              <div>
                <div className="font-medium text-white mb-1">Daily Logging</div>
                <div className="text-slate-300 text-xs leading-relaxed">
                  Lecture details, research, and admin duties with a 2-day edit window.
                </div>
              </div>
              <div>
                <div className="font-medium text-white mb-1">Role Access</div>
                <div className="text-slate-300 text-xs leading-relaxed">
                  Tailored workspaces for administrators, department heads, and faculty.
                </div>
              </div>
              <div>
                <div className="font-medium text-white mb-1">Verified Reports</div>
                <div className="text-slate-300 text-xs leading-relaxed">
                  Monthly workload summaries exported straight to PDF and Excel.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white">
        <div className="lg:hidden">
          <span className="font-display text-xl font-bold tracking-tight text-[#0F1B2D]">
            FacultyLedger
          </span>
        </div>

        <div className="max-w-md w-full mx-auto my-auto py-12">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0F1B2D] mb-3 text-balance">
            Sign in to your workspace
          </h2>
          <p className="text-sm text-[#4A5769] leading-relaxed mb-8">
            Use your institutional Google account to record daily academic tasks, track departmental KPIs, and review monthly evaluation reports.
          </p>

          {authError && (
            <div className="mb-6 p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-sm text-[#991B1B]">
              {authError}
            </div>
          )}

          <button
            onClick={() => void signInWithGoogle()}
            className="w-full h-12 px-5 bg-[#1B3B6F] hover:bg-[#142D56] text-white font-medium text-sm rounded-md flex items-center justify-center gap-3 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Continue with Google</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="mt-10 pt-8 border-t border-[#E2E6EC] space-y-4">
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#1B3B6F] mt-0.5 shrink-0" />
              <div className="text-xs text-[#4A5769] leading-relaxed">
                <span className="font-semibold text-[#0F1B2D]">2-day entry policy:</span> Past entries lock automatically after 48 hours to preserve reporting accuracy.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" />
              <div className="text-xs text-[#4A5769] leading-relaxed">
                <span className="font-semibold text-[#0F1B2D]">Recognition tracking:</span> Monthly, semester, and session top performers update automatically from verified logs.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-[#A66E14] mt-0.5 shrink-0" />
              <div className="text-xs text-[#4A5769] leading-relaxed">
                <span className="font-semibold text-[#0F1B2D]">Automated exports:</span> Department heads can export complete faculty evaluations to PDF and Excel.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#475569] mt-0.5 shrink-0" />
              <div className="text-xs text-[#4A5769] leading-relaxed">
                <span className="font-semibold text-[#0F1B2D]">Scoped permissions:</span> Pre-assigned department heads automatically receive departmental review access on sign-in.
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#6D7A8C] flex items-center justify-between gap-4">
          <span>FacultyLedger</span>
          <span>Role-based institutional evaluation</span>
        </div>
      </div>
    </div>
  );
}
