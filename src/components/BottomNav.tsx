import { CalendarDays, Home, ListOrdered, UserRound } from 'lucide-react';
import { AppTab } from '../types/earnings';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: { id: AppTab; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'الرئيسية', Icon: Home },
  { id: 'history', label: 'السجل', Icon: ListOrdered },
  { id: 'months', label: 'الأشهر', Icon: CalendarDays },
  { id: 'account', label: 'الحساب', Icon: UserRound },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="التنقل السفلي"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#041C14]/95 backdrop-blur-md border-t border-emerald-900/70"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div className="grid grid-cols-4 h-14 sm:h-16">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isActive ? 'text-emerald-300' : 'text-emerald-100/60 hover:text-emerald-100'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-semibold whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
