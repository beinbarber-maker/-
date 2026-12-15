import { formatNumber } from '../lib/money';

interface SummaryEmeraldCardProps {
  grandTotal: number;
  monthlyTotal: number;
  dailyTotal: number;
  monthLabel?: string;
  loading?: boolean;
}

export function SummaryEmeraldCard({
  grandTotal,
  monthlyTotal,
  dailyTotal,
  monthLabel,
  loading = false,
}: SummaryEmeraldCardProps) {
  return (
    <section
      aria-label="ملخص الأرباح"
      className="relative overflow-hidden rounded-2xl border border-emerald-700/50 bg-gradient-to-br from-[#0F6445] via-[#0B4D35] to-[#063222] p-4 sm:p-7 text-white"
    >
      {/* Subtle ambient highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-16 w-48 h-48 rounded-full bg-emerald-400/10 blur-2xl"
      />

      <div className="relative space-y-3.5 sm:space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 sm:space-y-1.5">
            <p className="text-xs sm:text-sm font-medium text-emerald-100/85">إجمالي المبلغ</p>
            {loading ? (
              <div className="h-9 sm:h-10 w-44 bg-emerald-950/50 rounded-lg animate-pulse" />
            ) : (
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-4xl font-extrabold font-mono tabular-nums text-white">
                  {formatNumber(grandTotal)}
                </span>
                <span className="text-sm font-semibold text-emerald-200">د.ع</span>
              </div>
            )}
          </div>

          <span className="text-xs font-mono font-semibold text-emerald-100/90 border border-emerald-400/30 rounded-lg px-2.5 py-1 shrink-0">
            د.ع
          </span>
        </div>

        <div className="border-t border-emerald-300/20 pt-3 sm:pt-4 grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-100/80">
              {monthLabel ? `الوارد الشهري · ${monthLabel}` : 'الوارد الشهري'}
            </p>
            {loading ? (
              <div className="h-7 w-28 bg-emerald-950/50 rounded animate-pulse" />
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-white">
                  {formatNumber(monthlyTotal)}
                </span>
                <span className="text-xs font-medium text-emerald-200">د.ع</span>
              </div>
            )}
          </div>

          <div className="space-y-1 border-r border-emerald-300/20 pr-4">
            <p className="text-xs font-medium text-emerald-100/80">الوارد اليومي</p>
            {loading ? (
              <div className="h-7 w-24 bg-emerald-950/50 rounded animate-pulse" />
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-200">
                  {formatNumber(dailyTotal)}
                </span>
                <span className="text-xs font-medium text-emerald-200">د.ع</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
