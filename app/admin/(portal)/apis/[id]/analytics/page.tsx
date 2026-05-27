import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, BarChart3, CheckCircle2, XCircle, AlertTriangle, Users, Clock, Zap } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { AdminService } from '@/services/admin.service';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, { color: string; label: string }> = {
  SUCCESS:        { color: 'bg-[#00B894]', label: 'Success'        },
  FAILED:         { color: 'bg-[#D63031]', label: 'Failed'         },
  QUOTA_EXCEEDED: { color: 'bg-[#FDCB6E]', label: 'Quota exceeded' },
  RATE_LIMITED:   { color: 'bg-[#FDCB6E]', label: 'Rate limited'   },
  UNAUTHORIZED:   { color: 'bg-[#B2BEC3]', label: 'Unauthorized'   },
};

export default async function ApiAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data: Awaited<ReturnType<typeof AdminService.getApiAnalytics>>;
  try { data = await AdminService.getApiAnalytics(id); }
  catch { notFound(); }

  const maxDaily = Math.max(...data.dailyVolume.map((d) => d.count), 1);
  const totalCalls = data.totalCalls;

  return (
    <div>
      <Link href="/admin/apis" className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#B0B0B0] transition-colors mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to APIs
      </Link>
      <PageHeader
        title={`${data.api.name} — Analytics`}
        description="30-day performance and subscriber breakdown"
      />

      {/* ── Summary Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 mb-6">
        {[
          { icon: BarChart3,    label: 'Total Calls (30d)', value: totalCalls.toLocaleString(),          color: 'text-[#6C5CE7]', bg: 'bg-[#6C5CE7]/10' },
          { icon: CheckCircle2, label: 'Success Rate',      value: `${data.successRate}%`,               color: 'text-[#00B894]', bg: 'bg-[#00B894]/10' },
          { icon: Clock,        label: 'Avg Response',      value: `${data.avgResponseMs}ms`,            color: 'text-[#A78BFA]', bg: 'bg-[#A78BFA]/10' },
          { icon: Users,        label: 'Active Subscribers',value: data.api.activeSubscribers.toString(), color: 'text-[#74B9FF]', bg: 'bg-[#0984E3]/10' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="bg-[#121212] border border-white/8 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">{label}</p>
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', bg)}>
                <Icon className={cn('w-4 h-4', color)} />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-white">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── 7-day volume chart (2 cols) ─────────────────────────────── */}
        <div className="lg:col-span-2 bg-[#121212] border border-white/8 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-5">Daily Call Volume (7 days)</h2>
          {totalCalls === 0 ? (
            <div className="flex items-center justify-center h-40 text-sm text-[#555]">No call data yet</div>
          ) : (
            <div className="flex items-end justify-between gap-2 h-40">
              {data.dailyVolume.map(({ date, count }: { date: string; count: number }) => {
                const h = maxDaily > 0 ? Math.max(4, Math.round((count / maxDaily) * 144)) : 4;
                const day = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
                return (
                  <div key={date} className="flex flex-col items-center gap-1.5 flex-1">
                    <span className="text-[10px] text-[#555] font-mono">{count > 0 ? count : ''}</span>
                    <div
                      className="w-full rounded-t-sm bg-[#6C5CE7]/60 hover:bg-[#6C5CE7] transition-colors"
                      style={{ height: `${h}px` }}
                      title={`${date}: ${count} calls`}
                    />
                    <span className="text-[10px] text-[#555]">{day}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Status breakdown (1 col) ────────────────────────────────── */}
        <div className="bg-[#121212] border border-white/8 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-white mb-5">Request Breakdown</h2>
          {data.statusBreakdown.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-[#555]">No data yet</div>
          ) : (
            <div className="space-y-3">
              {data.statusBreakdown.map(({ status, count }: { status: string; count: number }) => {
                const s = STATUS_STYLES[status] ?? { color: 'bg-[#555]', label: status };
                const pct = totalCalls > 0 ? Math.round((count / totalCalls) * 100) : 0;
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <div className={cn('w-2 h-2 rounded-full', s.color)} />
                        <span className="text-[#B0B0B0]">{s.label}</span>
                      </div>
                      <span className="text-[#666] font-mono">{count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 bg-[#1A1A1A] rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full transition-all', s.color)} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Top subscribers ───────────────────────────────────────────── */}
      <div className="mt-5 bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/8">
          <Users className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Top Subscribers (30d)</h2>
        </div>

        {data.topSubscribers.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#555]">No subscriber activity yet</div>
        ) : (
          <div className="divide-y divide-white/5">
            {data.topSubscribers.map((sub, i) => {
              const maxC = data.topSubscribers[0]?.callCount ?? 1;
              const w = Math.round((sub.callCount / maxC) * 100);
              return (
                <div key={sub.userId} className="flex items-center gap-4 px-5 py-4 hover:bg-[#1A1A1A] transition-colors">
                  <span className="text-xs font-bold text-[#555] w-4 shrink-0">#{i + 1}</span>
                  <div className="w-8 h-8 rounded-full bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-[#A78BFA]">{sub.name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{sub.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-[#1A1A1A] rounded-full h-1.5 overflow-hidden max-w-32">
                        <div className="h-full bg-[#6C5CE7]/60 rounded-full" style={{ width: `${w}%` }} />
                      </div>
                      <span className="text-xs text-[#666] font-mono">{sub.callCount} calls</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
