import { cn } from '@/lib/utils';

type Status = 'online' | 'offline' | 'error' | 'warning' | 'pending';

const STATUS_STYLES: Record<Status, string> = {
  online:  'bg-[#00B894] shadow-[0_0_6px_rgba(0,184,148,0.6)]',
  error:   'bg-[#D63031] shadow-[0_0_6px_rgba(214,48,49,0.6)]',
  warning: 'bg-[#FD79A8] shadow-[0_0_6px_rgba(253,121,168,0.5)]',
  offline: 'bg-[#444]',
  pending: 'bg-[#FDCB6E] shadow-[0_0_6px_rgba(253,203,110,0.5)]',
};

interface StatusDotProps {
  status: Status;
  className?: string;
  label?: string;
}

export function StatusDot({ status, className, label }: StatusDotProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span
        className={cn('w-2 h-2 rounded-full inline-block', STATUS_STYLES[status])}
        aria-label={`Status: ${label ?? status}`}
      />
      {label && <span className="text-xs text-[#B0B0B0] capitalize">{label}</span>}
    </span>
  );
}

/** Larger pill badge version */
export function StatusBadge({ status, label }: { status: Status; label?: string }) {
  const TEXT: Record<Status, string> = {
    online:  'text-[#00B894]',
    error:   'text-[#D63031]',
    warning: 'text-[#FD79A8]',
    offline: 'text-[#666]',
    pending: 'text-[#FDCB6E]',
  };
  const BG: Record<Status, string> = {
    online:  'bg-[#00B894]/10 border-[#00B894]/20',
    error:   'bg-[#D63031]/10 border-[#D63031]/20',
    warning: 'bg-[#FD79A8]/10 border-[#FD79A8]/20',
    offline: 'bg-white/5 border-white/10',
    pending: 'bg-[#FDCB6E]/10 border-[#FDCB6E]/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border',
        BG[status],
        TEXT[status]
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full', STATUS_STYLES[status])} />
      {label ?? status}
    </span>
  );
}
