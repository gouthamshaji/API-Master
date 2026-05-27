import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  };
  className?: string;
  iconColor?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  iconColor = 'text-[#666]',
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-16 px-6',
        className
      )}
    >
      <div className="w-16 h-16 rounded-2xl bg-[#1A1A1A] border border-white/8 flex items-center justify-center mb-5">
        <Icon className={cn('w-7 h-7', iconColor)} strokeWidth={1.5} />
      </div>
      <h3 className="text-[17px] font-semibold text-white mb-2">{title}</h3>
      <p className="text-sm text-[#B0B0B0] max-w-sm leading-relaxed mb-6">
        {description}
      </p>
      {action && (
        <Button
          variant={action.variant ?? 'default'}
          onClick={action.onClick}
          className="min-w-[140px]"
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}
