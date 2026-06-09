'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  BarChart3, TrendingUp, Users, Zap, DollarSign,
  ArrowRight, RefreshCw, ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonMetricCard } from '@/components/ui/skeleton';

interface ApiStat {
  id:              string;
  name:            string;
  slug:            string;
  status:          string;
  pricingLabel:    string;
  subscriberCount: number;
  callCount30d:    number;
}

interface TopUser {
  userId:    string;
  name:      string;
  email:     string;
  callCount: number;
}

interface Stats {
  totalApis:                number;
  totalUsers:               number;
  totalActiveSubscriptions: number;
  totalCalls30d:            number;
  totalCallsToday:          number;
  successRate30d:           number;
  totalRevenue:             number;
  topApis:                  ApiStat[];
  topUsers:                 TopUser[];
}

function StatCard({ icon: Icon, label, value, sub, color, bg }: {
  icon: React.ElementType; label: string; value: string; sub?: string;
  color: string; bg: string;
}) {
  return (
    <div className="bg-[#121212] border border-white/8 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', bg)}>
          <Icon className={cn('w-4 h-4', color)} size={18} />
        </div>
      </div>
      <p className="text-3xl font-extrabold text-white tracking-tight">{value}</p>
      {sub && <p className="text-xs text-[#666] mt-1">{sub}</p>}
    </div>
  );
}

export default function AdminAnalyticsPage() {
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
      else setError(json.error ?? 'Failed to load analytics');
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
        <PageHeader title="Platform Analytics" description="Global traffic, API performance and user trends" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-6 mb-6">
          {[...Array(4)].map((_, i) => <SkeletonMetricCard key={i} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Platform Analytics" description="Global traffic, API performance and user trends" />
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 text-center mt-6">
          <p className="text-red-400 font-medium mb-3">{error}</p>
          <button onClick={() => fetchStats(true)} className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-lg text-red-300 text-sm transition-all">Retry</button>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const maxCalls = Math.max(...stats.topApis.map((a) => a.callCount30d), 1);
  const maxUserCalls = Math.max(...stats.topUsers.map((u) => u.callCount), 1);

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="Platform Analytics" description="Global traffic, API performance and user trends" />
        <button
          onClick={() => fetchStats(true)}
          disabled={refreshing}
          className="p-2 rounded-lg border border-white/8 hover:border-white/15 text-[#666] hover:text-white transition-all disabled:opacity-50"
        >
          <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <StatCard icon={Zap}        label="Calls (30 days)"    value={stats.totalCalls30d.toLocaleString()}        sub="across all APIs"        color="text-[#6C5CE7]" bg="bg-[#6C5CE7]/10" />
        <StatCard icon={TrendingUp} label="Success Rate"       value={`${stats.successRate30d}%`}                  sub="30-day average"          color="text-[#00B894]" bg="bg-[#00B894]/10" />
        <StatCard icon={Users}      label="Active Subscribers" value={stats.totalActiveSubscriptions.toLocaleString()} sub={`${stats.totalUsers} total users`} color="text-[#74B9FF]" bg="bg-[#0984E3]/10" />
        <StatCard icon={DollarSign} label="Total Revenue"      value={`$${stats.totalRevenue.toFixed(2)}`}         sub="lifetime"               color="text-[#FDCB6E]" bg="bg-[#FDCB6E]/10" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top APIs by Call Volume */}
        <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#6C5CE7]" />
              <h2 className="text-sm font-semibold text-white">Top APIs by Volume (30d)</h2>
            </div>
            <Link href="/admin/apis" className="text-xs text-[#6C5CE7] hover:text-[#A78BFA] transition-colors flex items-center gap-1">
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {stats.topApis.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#555]">No API call data yet</div>
          ) : (
            <div className="divide-y divide-white/5">
              {stats.topApis.slice(0, 8).map((api, i) => {
                const w = maxCalls > 0 ? Math.round((api.callCount30d / maxCalls) * 100) : 0;
                return (
                  <div key={api.id} className="flex items-center gap-3 px-5 py-3 hover:bg-[#1A1A1A] transition-colors">
                    <span className="text-xs font-bold text-[#555] w-4 shrink-0">#{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-semibold text-white truncate">{api.name}</p>
                        <span className="text-xs font-mono text-[#666] shrink-0 ml-2">{api.callCount30d.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 bg-[#1A1A1A] rounded-full overflow-hidden">
                        <div className="h-full bg-[#6C5CE7]/70 rounded-full transition-all" style={{ width: `${w}%` }} />
                      </div>
                    </div>
                    <Link href={`/admin/apis/${api.id}/analytics`} className="text-[#555] hover:text-[#6C5CE7] transition-colors shrink-0">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Users by Call Volume */}
        <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#74B9FF]" />
              <h2 className="text-sm font-semibold text-white">Top Users by Volume (30d)</h2>
            </div>
            <Link href="/admin/users" className="text-xs text-[#6C5CE7] hover:text-[#A78BFA] transition-colors flex items-center gap-1">
              All users <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {stats.topUsers.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#555]">No user activity yet</div>
          ) : (
            <div className="divide-y divide-white/5">
              {stats.topUsers.map((user, i) => {
                const w = maxUserCalls > 0 ? Math.round((user.callCount / maxUserCalls) * 100) : 0;
                return (
                  <div key={user.userId} className="flex items-center gap-3 px-5 py-3 hover:bg-[#1A1A1A] transition-colors">
                    <span className="text-xs font-bold text-[#555] w-4 shrink-0">#{i + 1}</span>
                    <div className="w-8 h-8 rounded-full bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-[#A78BFA]">{user.name.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs font-semibold text-white truncate">{user.name}</p>
                        <span className="text-xs font-mono text-[#666] shrink-0 ml-2">{user.callCount.toLocaleString()} calls</span>
                      </div>
                      <div className="h-1.5 bg-[#1A1A1A] rounded-full overflow-hidden">
                        <div className="h-full bg-[#74B9FF]/70 rounded-full transition-all" style={{ width: `${w}%` }} />
                      </div>
                      <p className="text-[10px] text-[#555] mt-0.5 truncate">{user.email}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick links to per-API analytics */}
      <div className="mt-5 bg-[#121212] border border-white/8 rounded-xl p-5">
        <p className="text-sm font-semibold text-white mb-1">Per-API Deep Dive</p>
        <p className="text-xs text-[#666] mb-4">Click the <ExternalLink className="w-3 h-3 inline" /> icon on any API above, or go to Manage APIs and click the analytics button on any row for detailed call volume, error rate, and subscriber breakdown.</p>
        <Link href="/admin/apis" className="inline-flex items-center gap-2 px-4 py-2 bg-[#6C5CE7]/15 hover:bg-[#6C5CE7]/25 border border-[#6C5CE7]/25 rounded-lg text-sm text-[#A78BFA] transition-all">
          <BarChart3 className="w-4 h-4" /> View per-API analytics
        </Link>
      </div>
    </div>
  );
}
