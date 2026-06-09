'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Zap, TrendingUp, Activity, CheckCircle2,
  XCircle, Clock, RefreshCw, ArrowRight,
  AlertTriangle, BarChart3, Key, Terminal,
  ShoppingBag, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { QuotaProgress } from '@/components/ui/quota-progress';
import { SkeletonMetricCard, SkeletonCard, SkeletonRow } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/ui/page-header';

// ── Types ──────────────────────────────────────────────────────────────────

interface Sub {
  id: string;
  status: string;
  totalQuota: number;
  remainingQuota: number;
  originalQuota: number;
  createdAt: string;
  api: { id: string; name: string; slug: string; endpoint: string };
}

interface Log {
  id: string;
  endpoint: string;
  method: string;
  statusCode: number;
  status: string;
  quotaConsumed: number;
  responseTimeMs: number;
  errorMessage: string | null;
  createdAt: string;
  api: { name: string; slug: string };
}

interface Stats {
  totalQuota: number;
  remainingQuota: number;
  usedQuota: number;
  quotaPercentage: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  avgResponseTime: number;
  activeSubscriptions: number;
  subscriptions: Sub[];
  recentLogs: Log[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, { text: string; dot: string }> = {
  SUCCESS:        { text: 'text-[#00B894]', dot: 'bg-[#00B894]' },
  FAILED:         { text: 'text-[#D63031]', dot: 'bg-[#D63031]' },
  QUOTA_EXCEEDED: { text: 'text-[#FDCB6E]', dot: 'bg-[#FDCB6E]' },
  RATE_LIMITED:   { text: 'text-[#FDCB6E]', dot: 'bg-[#FDCB6E]' },
  UNAUTHORIZED:   { text: 'text-[#B2BEC3]', dot: 'bg-[#B2BEC3]' },
};

const METHOD_COLORS: Record<string, string> = {
  GET:    'text-[#00B894] bg-[#00B894]/10',
  POST:   'text-[#74B9FF] bg-[#0984E3]/10',
  PUT:    'text-[#A78BFA] bg-[#6C5CE7]/10',
  DELETE: 'text-[#FF7675] bg-[#D63031]/10',
  PATCH:  'text-[#FD79A8] bg-[#FD79A8]/10',
};

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60_000)   return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  return `${Math.floor(diff / 3_600_000)}h ago`;
}

// ── Sub-components ─────────────────────────────────────────────────────────

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  iconColor,
  trend,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  iconColor: string;
  trend?: { up: boolean; text: string };
}) {
  return (
    <div className="bg-[#121212] border border-white/8 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold text-[#666] uppercase tracking-wider">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', `${iconColor}/15`)}>
          <Icon className={cn('w-4.5 h-4.5', iconColor)} size={18} />
        </div>
      </div>
      <p className="text-3xl font-extrabold text-white tracking-tight">{value}</p>
      {sub && <p className="text-xs text-[#666] mt-1">{sub}</p>}
      {trend && (
        <div className={cn('flex items-center gap-1 mt-2 text-xs font-medium', trend.up ? 'text-[#00B894]' : 'text-[#D63031]')}>
          <TrendingUp className={cn('w-3 h-3', !trend.up && 'rotate-180')} />
          {trend.text}
        </div>
      )}
    </div>
  );
}

function SubscriptionRow({ sub }: { sub: Sub }) {
  const used    = sub.totalQuota - sub.remainingQuota;
  const pctExact = sub.totalQuota > 0 ? (used / sub.totalQuota) * 100 : 0;
  const pct     = Math.round(pctExact);
  const pctLabel = pctExact === 0 ? '0%'
    : pctExact < 1 ? `${pctExact.toFixed(1)}%`
    : `${pct}%`;

  return (
    <div className="flex items-center gap-4 px-5 py-4 hover:bg-[#1A1A1A] transition-colors group">
      {/* API icon */}
      <div className="w-9 h-9 rounded-lg bg-[#6C5CE7]/12 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
        <Zap className="w-4 h-4 text-[#A78BFA]" />
      </div>

      {/* Name + endpoint */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Link
            href={`/marketplace/${sub.api.slug}`}
            className="text-sm font-semibold text-white truncate hover:text-[#A78BFA] transition-colors"
          >
            {sub.api.name}
          </Link>
          <span className="text-[10px] font-semibold text-[#00B894] bg-[#00B894]/10 border border-[#00B894]/20 px-1.5 py-0.5 rounded-full whitespace-nowrap">
            ACTIVE
          </span>
          <span className="text-xs text-[#555] whitespace-nowrap hidden sm:block">Valid indefinitely</span>
        </div>
        <div className="mt-1.5 flex items-center gap-3">
          <QuotaProgress used={used} total={sub.totalQuota} size="sm" className="flex-1 max-w-48" />
          <span className="text-xs text-[#666] whitespace-nowrap font-mono">
            {sub.remainingQuota.toLocaleString()} / {sub.totalQuota.toLocaleString()}
          </span>
          <span className={cn('text-xs font-semibold', pct >= 90 ? 'text-[#D63031]' : pct >= 70 ? 'text-[#FDCB6E]' : 'text-[#00B894]')}>
            {pctLabel} used {used > 0 && pctExact < 1 && <span className="text-[#555] font-normal">({used} calls)</span>}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <Link
          href="/api-keys"
          className="text-xs text-[#666] hover:text-[#A78BFA] flex items-center gap-1 transition-colors"
        >
          <Key className="w-3 h-3" /> Keys
        </Link>
        <Link
          href="/playground"
          className="text-xs text-[#666] hover:text-[#A78BFA] flex items-center gap-1 transition-colors"
        >
          <Terminal className="w-3 h-3" /> Test
        </Link>
      </div>
    </div>
  );
}

function LogRow({ log }: { log: Log }) {
  const s = STATUS_STYLES[log.status] ?? STATUS_STYLES.FAILED;
  const m = METHOD_COLORS[log.method] ?? METHOD_COLORS.GET;

  return (
    <div className="flex items-center gap-3 px-5 py-3 hover:bg-[#1A1A1A] transition-colors font-mono text-xs">
      <div className={cn('w-2 h-2 rounded-full shrink-0', s.dot)} />
      <span className={cn('font-bold px-1.5 py-0.5 rounded text-[10px]', m)}>
        {log.method}
      </span>
      <span className="text-[#666] w-24 shrink-0 truncate">{log.api.name}</span>
      <span className="text-[#B0B0B0] flex-1 truncate">{log.endpoint}</span>
      <span className={cn('w-8 text-right shrink-0', s.text)}>{log.statusCode}</span>
      <span className="text-[#666] w-14 text-right shrink-0">{log.responseTimeMs}ms</span>
      <span className="text-[#555] w-14 text-right shrink-0">{timeAgo(log.createdAt)}</span>
    </div>
  );
}

// ── Main Dashboard Page ────────────────────────────────────────────────────

export default function DashboardPage() {
  const [stats, setStats]         = useState<Stats | null>(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [sinceRefresh, setSinceRefresh] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStats = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res  = await fetch('/api/dashboard/stats');
      const json = await res.json();
      if (json.success) {
        setStats(json.data);
        setLastRefresh(new Date());
        setSinceRefresh(0);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load + 5s poll
  useEffect(() => {
    fetchStats();
    timerRef.current = setInterval(() => fetchStats(), 5000);

    // Count-up timer for "X seconds ago" display
    countRef.current = setInterval(() => setSinceRefresh((s) => s + 1), 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (countRef.current) clearInterval(countRef.current);
    };
  }, [fetchStats]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Your API usage overview and active subscriptions" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[...Array(4)].map((_, i) => <SkeletonMetricCard key={i} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2">
            {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <SkeletonRow key={i} />)}
          </div>
        </div>
      </div>
    );
  }

  // Empty state — no subscriptions yet
  if (!stats || stats.activeSubscriptions === 0) {
    return (
      <div>
        <PageHeader title="Dashboard" description="Your API usage overview and active subscriptions" />
        <div className="bg-[#121212] border border-white/8 rounded-2xl p-14 flex flex-col items-center justify-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center">
            <ShoppingBag className="w-8 h-8 text-[#6C5CE7]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-white font-bold text-lg mb-1">No active subscriptions</p>
            <p className="text-sm text-[#666] max-w-sm">
              Subscribe to an API from the marketplace to see your usage dashboard, quota stats, and request logs here.
            </p>
          </div>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all shadow-[0_0_16px_rgba(108,92,231,0.3)]"
          >
            Browse APIs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const successRate = stats.totalRequests > 0
    ? Math.round((stats.successfulRequests / stats.totalRequests) * 100)
    : 100;

  return (
    <div>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader
          title="Dashboard"
          description="Your API usage overview and active subscriptions"
        />
        <div className="flex items-center gap-3">
          {/* Live refresh indicator */}
          <div className="flex items-center gap-2 text-xs text-[#555]">
            <div className="relative">
              <div className="w-2 h-2 rounded-full bg-[#00B894]" />
              <div className="absolute inset-0 rounded-full bg-[#00B894] animate-ping opacity-50" />
            </div>
            <span>Live · refreshes every 5s</span>
            {lastRefresh && <span>· {sinceRefresh}s ago</span>}
          </div>
          <button
            onClick={() => fetchStats(true)}
            disabled={refreshing}
            className="p-1.5 rounded-lg border border-white/8 hover:border-white/15 text-[#666] hover:text-white transition-all disabled:opacity-50"
            aria-label="Refresh now"
          >
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* ── 4 Metric Cards ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <MetricCard
          icon={Zap}
          label="Total Quota"
          value={stats.totalQuota >= 1_000_000 ? `${(stats.totalQuota / 1_000_000).toFixed(1)}M` : stats.totalQuota.toLocaleString()}
          sub={`${stats.remainingQuota.toLocaleString()} remaining · valid indefinitely`}
          iconColor="text-[#6C5CE7]"
        />
        <MetricCard
          icon={BarChart3}
          label="Quota Used"
          value={`${stats.quotaPercentage}%`}
          sub={`${stats.usedQuota.toLocaleString()} of ${stats.totalQuota.toLocaleString()} calls used`}
          iconColor={stats.quotaPercentage >= 90 ? 'text-[#D63031]' : stats.quotaPercentage >= 70 ? 'text-[#FDCB6E]' : 'text-[#00B894]'}
        />
        <MetricCard
          icon={Activity}
          label="Active APIs"
          value={stats.activeSubscriptions}
          sub="One-time quota packs — no expiry"
          iconColor="text-[#00B894]"
        />
        <MetricCard
          icon={TrendingUp}
          label="Requests (30d)"
          value={stats.totalRequests.toLocaleString()}
          sub={`${successRate}% success · avg ${stats.avgResponseTime}ms`}
          iconColor="text-[#A78BFA]"
          trend={stats.totalRequests > 0 ? { up: successRate >= 95, text: `${successRate}% success rate` } : undefined}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Subscriptions (2 cols) ──────────────────────────────────── */}
        <div className="lg:col-span-2 bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div>
              <h2 className="text-sm font-semibold text-white">Active Subscriptions</h2>
              <p className="text-xs text-[#666] mt-0.5">{stats.activeSubscriptions} API{stats.activeSubscriptions !== 1 ? 's' : ''} · Quota valid indefinitely</p>
            </div>
            <Link
              href="/marketplace"
              className="text-xs text-[#666] hover:text-[#A78BFA] flex items-center gap-1 transition-colors"
            >
              Browse more <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="divide-y divide-white/5">
            {stats.subscriptions.map((sub) => (
              <SubscriptionRow key={sub.id} sub={sub} />
            ))}
          </div>

          {/* Overall quota summary */}
          <div className="px-5 py-4 border-t border-white/8 bg-[#111]">
            <div className="flex items-center justify-between text-xs text-[#666] mb-2">
              <span>Overall quota utilisation</span>
              <span className="font-mono">{stats.usedQuota.toLocaleString()} / {stats.totalQuota.toLocaleString()} calls</span>
            </div>
            <QuotaProgress used={stats.usedQuota} total={stats.totalQuota} size="md" />
          </div>
        </div>

        {/* ── Live Logs Panel (1 col) ─────────────────────────────────── */}
        <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/8">
            <div className="flex items-center gap-2">
              <div className="relative">
                <div className="w-2 h-2 rounded-full bg-[#00B894]" />
                <div className="absolute inset-0 rounded-full bg-[#00B894] animate-ping opacity-40" />
              </div>
              <h2 className="text-sm font-semibold text-white">Live Requests</h2>
            </div>
            <Link href="/logs" className="text-xs text-[#666] hover:text-[#A78BFA] transition-colors flex items-center gap-1">
              All logs <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {stats.recentLogs.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Terminal className="w-8 h-8 text-[#333] mx-auto mb-2" strokeWidth={1.5} />
              <p className="text-sm text-[#555]">No requests yet</p>
              <p className="text-xs text-[#444] mt-1">Generate an API key and start calling!</p>
            </div>
          ) : (
            <div className="overflow-hidden">
              {/* Column headers */}
              <div className="flex items-center gap-3 px-5 py-2 border-b border-white/5 font-mono text-[10px] text-[#444] uppercase tracking-wider">
                <span className="w-2 shrink-0" />
                <span className="w-10 shrink-0">MTD</span>
                <span className="w-24 shrink-0">API</span>
                <span className="flex-1">Endpoint</span>
                <span className="w-8 text-right shrink-0">SC</span>
                <span className="w-14 text-right shrink-0">Time</span>
                <span className="w-14 text-right shrink-0">When</span>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {stats.recentLogs.slice(0, 8).map((log) => (
                  <LogRow key={log.id} log={log} />
                ))}
              </div>
            </div>
          )}

          {/* Success / fail summary */}
          {stats.recentLogs.length > 0 && (
            <div className="px-5 py-3 border-t border-white/8 flex items-center gap-4 bg-[#111]">
              <div className="flex items-center gap-1.5 text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00B894]" />
                <span className="text-[#00B894] font-semibold">{stats.successfulRequests}</span>
                <span className="text-[#555]">success</span>
              </div>
              {stats.failedRequests > 0 && (
                <div className="flex items-center gap-1.5 text-xs">
                  <XCircle className="w-3.5 h-3.5 text-[#D63031]" />
                  <span className="text-[#D63031] font-semibold">{stats.failedRequests}</span>
                  <span className="text-[#555]">failed</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs ml-auto">
                <Clock className="w-3.5 h-3.5 text-[#666]" />
                <span className="text-[#666]">{stats.avgResponseTime}ms avg</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Quick Actions ───────────────────────────────────────────────── */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { href: '/api-keys',   icon: Key,      label: 'Manage API Keys',   desc: 'Generate or revoke keys',      color: 'text-[#6C5CE7]', bg: 'bg-[#6C5CE7]/10' },
          { href: '/playground', icon: Terminal, label: 'API Playground',    desc: 'Test your APIs live',          color: 'text-[#00B894]', bg: 'bg-[#00B894]/10' },
          { href: '/logs',       icon: Activity, label: 'View All Logs',     desc: 'Filter & export request logs', color: 'text-[#A78BFA]', bg: 'bg-[#A78BFA]/10' },
        ].map(({ href, icon: Icon, label, desc, color, bg }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 bg-[#121212] border border-white/8 rounded-xl p-4 hover:border-white/15 hover:-translate-y-0.5 transition-all group"
          >
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', bg)}>
              <Icon className={cn('w-5 h-5', color)} />
            </div>
            <div>
              <p className="text-sm font-semibold text-white group-hover:text-[#A78BFA] transition-colors">{label}</p>
              <p className="text-xs text-[#666]">{desc}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#444] group-hover:text-[#6C5CE7] ml-auto transition-all group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      {/* Refreshing overlay hint */}
      {refreshing && (
        <div className="fixed bottom-6 right-6 flex items-center gap-2 bg-[#1A1A1A] border border-white/10 rounded-full px-4 py-2 text-xs text-[#B0B0B0] shadow-xl z-50">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6C5CE7]" />
          Refreshing…
        </div>
      )}
    </div>
  );
}
