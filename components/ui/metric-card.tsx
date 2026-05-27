import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  trend?: { value: string; positive: boolean };
  className?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-[#6C5CE7]',
  iconBg = 'bg-[#6C5CE7]/10',
  trend,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        'bg-[#121212] border border-white/8 rounded-xl p-5 flex flex-col gap-3 transition-all hover:border-white/12 hover:shadow-[0_4px_12px_rgba(0,0,0,0.4)]',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">{title}</p>
        <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', iconBg)}>
          <Icon className={cn('w-4 h-4', iconColor)} />
        </div>
      </div>
      <div>
        <p className="text-3xl font-bold text-white leading-none tracking-tight">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </p>
        {subtitle && (
          <p className="text-xs text-[#666] mt-1">{subtitle}</p>
        )}
      </div>
      {trend && (
        <p
          className={cn(
            'text-xs font-medium',
            trend.positive ? 'text-[#00B894]' : 'text-[#D63031]'
          )}
        >
          {trend.positive ? '▲' : '▼'} {trend.value}
        </p>
      )}
    </div>
  );
}
