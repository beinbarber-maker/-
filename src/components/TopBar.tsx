import { LogIn, LogOut } from 'lucide-react';
import { AppTab } from '../types/earnings';

interface TopBarProps {
  isAuthenticated: boolean;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  authBusy: boolean;
}

const TABS: { id: AppTab; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'history', label: 'السجل' },
  { id: 'months', label: 'الأشهر' },
  { id: 'account', label: 'الحساب' },
];

export function TopBar({
  isAuthenticated,
  activeTab,
  onSelectTab,
  onSignIn,
  onSignOut,
  authBusy,
}: TopBarProps) {
  return (
    <header
      className="sticky top-0 z-30 bg-[#031912]/95 backdrop-blur-md border-b border-emerald-900/60"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
        <a
          href="#top"
          className="inline-flex items-center gap-2 text-base sm:text-xl font-bold font-display tracking-normal text-white whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-lg overflow-hidden border border-emerald-400/40 shrink-0 bg-[#063222]">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-full h-full object-cover"
              aria-hidden="true"
            />
          </span>
          <span>أرباح مشروعي</span>
        </a>

        {isAuthenticated ? (
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-emerald-300 border-emerald-400 font-semibold'
                      : 'text-emerald-100/75 border-transparent hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="أقسام الصفحة"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-emerald-100/80"
          >
            <a
              href="#showcase"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              ملخص الأرباح
            </a>
            <a
              href="#entry-preview"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              تسجيل الأرباح
            </a>
          </nav>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-100 bg-emerald-900/45 border border-emerald-700/60 rounded-lg hover:bg-emerald-800/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#189E66] to-[#117A4E] rounded-lg hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{authBusy ? 'جاري الدخول...' : 'الدخول عبر Google'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
