'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, TrendingUp, Users, Activity, DollarSign,
  Code2, ArrowRight, RefreshCw, CheckCircle2, Loader2,
  Zap, BarChart3, ShieldCheck, Clock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonMetricCard } from '@/components/ui/skeleton';

interface ApiStat {
  id:              string;
  name:            string;
  slug:            string;
  status:          string;
  category:        string | null;
  pricingLabel:    string;
  subscriberCount: number;
  callCount30d:    number;
}

interface AdminAction {
  id:         string;
  action:     string;
  targetType: string;
  targetId:   string;
  reason:     string | null;
  createdAt:  string;
}

interface TopUser {
  userId:    string;
  name:      string;
  email:     string;
  callCount: number;
}

interface Stats {
  totalApis:             number;
  totalUsers:            number;
  totalActiveSubscriptions: number;
  totalCalls30d:         number;
  totalCallsToday:       number;
  successRate30d:        number;
  totalRevenue:          number;
  topApis:               ApiStat[];
  topUsers:              TopUser[];
  recentActions:         AdminAction[];
}

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: 'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/20',
  DRAFT:     'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20',
  ARCHIVED:  'text-[#555]    bg-white/5       border-white/10',
};

const ACTION_COLORS: Record<string, string> = {
  CREATE:      'text-[#00B894]',
  UPDATE:      'text-[#74B9FF]',
  DELETE:      'text-[#FF7675]',
  PUBLISH:     'text-[#A78BFA]',
  UNPUBLISH:   'text-[#FDCB6E]',
  QUOTA_ADJUST:'text-[#FD79A8]',
};

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60_000)    return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function StatCard({ icon: Icon, label, value, sub, color, bg }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string;
  color: string; bg: string;
}) {
  return (
    <div className="bg-[#121212] border border-white/8 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', bg)}>
          <Icon className={cn('w-4.5 h-4.5', color)} size={18} />
        </div>
      </div>
      <p className="text-3xl font-extrabold text-white tracking-tight">{value}</p>
      {sub && <p className="text-xs text-[#666] mt-1">{sub}</p>}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats,     setStats]     = useState<Stats | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing] = useState(false);
  const [error,     setError]     = useState<string | null>(null);

  const fetchStats = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    setError(null);
    try {
      const res  = await fetch('/api/admin/stats');
      const json = await res.json();
      if (json.success) setStats(json.data);
      else setError(json.error ?? 'Failed to load stats');
    } catch {
      setError('Network error — could not reach server');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Admin Dashboard" description="Platform-wide metrics and controls" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4 mb-6">
          {[...Array(6)].map((_, i) => <SkeletonMetricCard key={i} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Admin Dashboard" description="Platform-wide metrics and controls" />
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 text-center">
          <p className="text-red-400 font-medium mb-3">{error}</p>
          <button
            onClick={() => fetchStats(true)}
            className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-lg text-red-300 text-sm transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const maxCalls = Math.max(...stats.topApis.map((a) => a.callCount30d), 1);

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="Admin Dashboard" description="Platform-wide metrics and controls" />
        <button
          onClick={() => fetchStats(true)}
          disabled={refreshing}
          className="p-2 rounded-lg border border-white/8 hover:border-white/15 text-[#666] hover:text-white transition-all disabled:opacity-50"
        >
          <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
        </button>
      </div>

      {/* ── 6 Metric Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4 mb-6">
        <StatCard icon={Code2}       label="Total APIs"        value={stats.totalApis}                       sub="All statuses"                   color="text-[#6C5CE7]" bg="bg-[#6C5CE7]/10" />
        <StatCard icon={Users}       label="Users"             value={stats.totalUsers}                      sub="Active accounts"                color="text-[#74B9FF]" bg="bg-[#0984E3]/10" />
        <StatCard icon={Activity}    label="Active Subs"       value={stats.totalActiveSubscriptions}        sub="Quota packs live"               color="text-[#00B894]" bg="bg-[#00B894]/10" />
        <StatCard icon={BarChart3}   label="Calls Today"       value={stats.totalCallsToday.toLocaleString()} sub="Since midnight"                color="text-[#A78BFA]" bg="bg-[#A78BFA]/10" />
        <StatCard icon={TrendingUp}  label="Calls (30d)"       value={stats.totalCalls30d.toLocaleString()}  sub={`${stats.successRate30d}% success`} color="text-[#FD79A8]" bg="bg-[#FD79A8]/10" />
        <StatCard icon={DollarSign}  label="Revenue"           value={`$${stats.totalRevenue.toFixed(2)}`}   sub="All-time (mock)"                color="text-[#FDCB6E]" bg="bg-[#FDCB6E]/10" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── API Performance Table (2 cols) ─────────────────────────── */}
        <div className="lg:col-span-2 bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#6C5CE7]" />
              <h2 className="text-sm font-semibold text-white">API Performance</h2>
              <span className="text-xs text-[#555]">30-day</span>
            </div>
            <Link href="/admin/apis" className="text-xs text-[#666] hover:text-[#A78BFA] flex items-center gap-1 transition-colors">
              Manage all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {stats.topApis.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#555]">No APIs yet. <Link href="/admin/apis/new" className="text-[#6C5CE7]">Create one →</Link></div>
          ) : (
            <div className="divide-y divide-white/5">
              {stats.topApis.map((api) => {
                const barW = maxCalls > 0 ? Math.round((api.callCount30d / maxCalls) * 100) : 0;
                return (
                  <div key={api.id} className="flex items-center gap-4 px-5 py-4 hover:bg-[#1A1A1A] transition-colors group">
                    <div className="w-8 h-8 rounded-lg bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                      <Zap className="w-4 h-4 text-[#A78BFA]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Link href={`/admin/apis/${api.id}/analytics`} className="text-sm font-semibold text-white hover:text-[#A78BFA] transition-colors truncate">
                          {api.name}
                        </Link>
                        <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full border', STATUS_STYLES[api.status] ?? STATUS_STYLES.DRAFT)}>
                          {api.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-[#1A1A1A] rounded-full h-1.5 overflow-hidden">
                          <div className="h-full bg-[#6C5CE7]/60 rounded-full transition-all" style={{ width: `${barW}%` }} />
                        </div>
                        <span className="text-xs text-[#666] whitespace-nowrap font-mono">{api.callCount30d.toLocaleString()} calls</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-[#A78BFA]">{api.subscriberCount}</p>
                      <p className="text-[10px] text-[#555]">subs</p>
                    </div>
                    <Link href={`/admin/apis/${api.id}/analytics`} className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <BarChart3 className="w-4 h-4 text-[#555] hover:text-[#A78BFA]" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between px-5 py-3 border-t border-white/8 bg-[#111]">
            <Link href="/admin/apis/new" className="flex items-center gap-1.5 text-xs text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
              <Code2 className="w-3.5 h-3.5" /> Create new API
            </Link>
            <span className="text-xs text-[#555]">{stats.topApis.length} APIs</span>
          </div>
        </div>

        {/* ── Recent Admin Actions (1 col) ───────────────────────────── */}
        <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/8">
            <ShieldCheck className="w-4 h-4 text-[#6C5CE7]" />
            <h2 className="text-sm font-semibold text-white">Admin Actions</h2>
          </div>

          {stats.recentActions.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#555]">No admin actions yet</div>
          ) : (
            <div className="divide-y divide-white/5">
              {stats.recentActions.map((a) => (
                <div key={a.id} className="px-5 py-3.5 hover:bg-[#1A1A1A] transition-colors">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className={cn('text-xs font-bold', ACTION_COLORS[a.action] ?? 'text-[#B0B0B0]')}>
                      {a.action}
                    </span>
                    <span className="text-[10px] text-[#555]">{timeAgo(a.createdAt)}</span>
                  </div>
                  <p className="text-xs text-[#B0B0B0] truncate">{a.reason ?? `${a.action} on ${a.targetType}`}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Top Users ──────────────────────────────────────────────────── */}
      {stats.topUsers.length > 0 && (
        <div className="mt-5 bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#6C5CE7]" />
              <h2 className="text-sm font-semibold text-white">Top Users</h2>
              <span className="text-xs text-[#555]">by calls (30d)</span>
            </div>
            <Link href="/admin/users" className="text-xs text-[#666] hover:text-[#A78BFA] flex items-center gap-1 transition-colors">
              All users <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-white/5">
            {stats.topUsers.map((u, i) => {
              const maxC = stats.topUsers[0]?.callCount ?? 1;
              const w = Math.round((u.callCount / maxC) * 100);
              return (
                <div key={u.userId} className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#1A1A1A] transition-colors">
                  <span className="text-xs font-bold text-[#555] w-4 shrink-0">#{i + 1}</span>
                  <div className="w-8 h-8 rounded-full bg-[#0984E3]/10 border border-[#0984E3]/20 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-[#74B9FF]">{u.name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{u.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-[#1A1A1A] rounded-full h-1.5 overflow-hidden max-w-32">
                        <div className="h-full bg-[#74B9FF]/60 rounded-full" style={{ width: `${w}%` }} />
                      </div>
                      <span className="text-xs text-[#666] font-mono">{u.callCount.toLocaleString()} calls</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#555] hidden sm:block truncate max-w-[140px]">{u.email}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick-action strip */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { href: '/admin/apis/new',    icon: Code2,     label: 'New API',            desc: 'Create and publish a new API'          },
          { href: '/admin/subscribers', icon: Users,     label: 'Subscribers',        desc: 'View and manage quota assignments'     },
          { href: '/marketplace',       icon: ArrowRight,label: 'View Marketplace',   desc: 'See the public API marketplace'       },
        ].map(({ href, icon: Icon, label, desc }) => (
          <Link key={href} href={href}
            className="flex items-center gap-3 bg-[#121212] border border-white/8 rounded-xl p-4 hover:border-white/15 hover:-translate-y-0.5 transition-all group">
            <div className="w-9 h-9 rounded-lg bg-[#6C5CE7]/10 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 text-[#A78BFA]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white group-hover:text-[#A78BFA] transition-colors">{label}</p>
              <p className="text-xs text-[#666]">{desc}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#444] group-hover:text-[#6C5CE7] ml-auto transition-all group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </div>
  );
}
