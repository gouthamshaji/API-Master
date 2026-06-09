import { cn } from '@/lib/utils';

interface QuotaProgressProps {
  used: number;
  total: number;
  showLabel?: boolean;
  showCount?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function getQuotaColor(pct: number): string {
  if (pct >= 95) return 'bg-[#D63031]';  // critical — red
  if (pct >= 80) return 'bg-[#FD79A8]';  // warning — pink
  if (pct >= 60) return 'bg-[#FDCB6E]';  // caution — yellow
  return 'bg-[#00B894]';                  // healthy — green
}

function getGlowColor(pct: number): string {
  if (pct >= 95) return 'shadow-[0_0_8px_rgba(214,48,49,0.4)]';
  if (pct >= 80) return 'shadow-[0_0_8px_rgba(253,121,168,0.3)]';
  return '';
}

const SIZE_MAP = { sm: 'h-1', md: 'h-1.5', lg: 'h-2' };

export function QuotaProgress({
  used,
  total,
  showLabel = false,
  showCount = false,
  size = 'md',
  className,
}: QuotaProgressProps) {
  const pct        = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const pctRounded = Math.round(pct);
  const remaining  = total - used;
  const barColor   = getQuotaColor(pctRounded);
  const glowClass  = getGlowColor(pctRounded);

  // Display label: show one decimal place when < 1% but > 0, otherwise integer
  const pctLabel = pct === 0 ? '0%'
    : pct < 1   ? `${pct.toFixed(1)}%`
    : `${pctRounded}%`;

  // Bar width: use at least 2px equivalent (0.5%) when there's any usage so
  // the bar is always visible — prevents the "nothing happened" confusion.
  const barWidth = used > 0 ? `max(4px, ${pct}%)` : '0%';

  return (
    <div className={cn('w-full', className)}>
      {(showLabel || showCount) && (
        <div className="flex items-center justify-between mb-1.5 text-xs text-[#666]">
          {showLabel && <span>{pctLabel} used</span>}
          {showCount && (
            <span className="font-mono">
              {remaining.toLocaleString()} / {total.toLocaleString()} left
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          'w-full bg-[#1A1A1A] rounded-full overflow-hidden',
          SIZE_MAP[size]
        )}
        role="progressbar"
        aria-valuenow={pctRounded}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500',
            barColor,
            glowClass,
            pctRounded >= 95 && 'animate-glow-pulse'
          )}
          style={{ width: barWidth }}
        />
      </div>
    </div>
  );
}
