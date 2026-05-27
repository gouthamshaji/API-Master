import Link from 'next/link';
import { cn } from '@/lib/utils';
import { QuotaProgress } from './quota-progress';
import { StatusBadge } from './status-dot';
import { ArrowRight, Zap } from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  'Data':          'text-[#74B9FF] bg-[#74B9FF]/10',
  'AI':            'text-[#A78BFA] bg-[#A78BFA]/10',
  'Finance':       'text-[#00B894] bg-[#00B894]/10',
  'Communication': 'text-[#FD79A8] bg-[#FD79A8]/10',
  'Location':      'text-[#FDCB6E] bg-[#FDCB6E]/10',
  'Analytics':     'text-[#0984E3] bg-[#0984E3]/10',
  'Utility':       'text-[#B0B0B0] bg-[#B0B0B0]/10',
  'Weather':       'text-[#74B9FF] bg-[#74B9FF]/10',
};

export interface ApiCardData {
  id: string;
  name: string;
  slug: string;
  description: string;
  category?: string | null;
  pricingLabel: string;
  quotaPackSize: number;
  subscriberCount?: number;
  status?: string;
}

interface ApiCardProps {
  api: ApiCardData;
  subscribed?: boolean;
  className?: string;
}

export function ApiCard({ api, subscribed = false, className }: ApiCardProps) {
  const categoryStyle = api.category ? (CATEGORY_COLORS[api.category] ?? 'text-[#B0B0B0] bg-[#B0B0B0]/10') : 'text-[#B0B0B0] bg-[#B0B0B0]/10';

  return (
    <Link
      href={`/marketplace/${api.slug}`}
      className={cn(
        'group relative flex flex-col gap-4 bg-[#121212] border border-white/8 rounded-xl p-5 transition-all duration-200 hover:border-white/15 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.5)]',
        className
      )}
    >
      {/* Gradient overlay on hover */}
      <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#6C5CE7]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', categoryStyle)}>
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-[15px] leading-tight group-hover:text-[#A78BFA] transition-colors">
              {api.name}
            </h3>
            {api.category && (
              <span className="text-xs text-[#666]">{api.category}</span>
            )}
          </div>
        </div>
        {subscribed && <StatusBadge status="online" label="Active" />}
      </div>

      {/* Description */}
      <p className="text-sm text-[#B0B0B0] leading-relaxed line-clamp-2">
        {api.description}
      </p>

      {/* Stats row */}
      {api.subscriberCount !== undefined && (
        <div className="flex items-center gap-4 text-xs text-[#666]">
          <span>{api.subscriberCount.toLocaleString()} subscribers</span>
          <span>{api.quotaPackSize.toLocaleString()} calls/pack</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-white/8 mt-auto">
        <span className="text-[#6C5CE7] font-bold text-base">{api.pricingLabel}</span>
        <span className="flex items-center gap-1 text-xs text-[#666] group-hover:text-[#A78BFA] transition-colors">
          View API <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
