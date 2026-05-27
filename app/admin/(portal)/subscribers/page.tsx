'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Users, Search, ChevronLeft, ChevronRight,
  SlidersHorizontal, Loader2, AlertCircle, X, Zap,
  CheckCircle2, TrendingUp, TrendingDown, RefreshCcw,
  PauseCircle, PlayCircle, Eye, Key, Calendar,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { QuotaProgress } from '@/components/ui/quota-progress';
import { SkeletonRow } from '@/components/ui/skeleton';
import { toast } from 'sonner';

// ── Types ──────────────────────────────────────────────────────────────────

interface Subscriber {
  id:             string;
  status:         string;
  totalQuota:     number;
  remainingQuota: number;
  originalQuota:  number;
  createdAt:      string;
  user: { id: string; name: string; email: string };
  api:  { id: string; name: string; slug: string };
}

interface SubscriberDetail extends Subscriber {
  apiKeys: { id: string; name: string; keyPrefix: string; keyLastFour: string; lastUsedAt: string | null }[];
  user:    Subscriber['user'] & { createdAt?: string };
  api:     Subscriber['api']  & { pricingLabel?: string };
}

interface ApiOption { id: string; name: string; }

const PAGE_SIZE = 20;

const STATUS_BADGE: Record<string, string> = {
  ACTIVE:    'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/20',
  CANCELLED: 'text-[#555] bg-white/5 border-white/10',
  SUSPENDED: 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20',
  PENDING:   'text-[#74B9FF] bg-[#0984E3]/10 border-[#0984E3]/20',
};

// ── Subscriber Detail Modal ─────────────────────────────────────────────────

function DetailModal({ subId, onClose, onStatusChange }: {
  subId:          string;
  onClose:        () => void;
  onStatusChange: (id: string, newStatus: string) => void;
}) {
  const [sub,        setSub]        = useState<SubscriberDetail | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [suspending, setSuspending] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/subscribers/${subId}`)
      .then((r) => r.json())
      .then((j) => { if (j.success) setSub(j.data); })
      .finally(() => setLoading(false));
  }, [subId]);

  const toggleSuspend = async () => {
    if (!sub) return;
    const shouldSuspend = sub.status !== 'SUSPENDED';
    setSuspending(true);
    try {
      const res  = await fetch(`/api/admin/subscribers/${sub.id}/suspend`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ suspend: shouldSuspend }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Operation failed');
      const newStatus = shouldSuspend ? 'SUSPENDED' : 'ACTIVE';
      setSub((s) => s ? { ...s, status: newStatus } : s);
      onStatusChange(sub.id, newStatus);
      toast.success(shouldSuspend ? 'Subscription suspended and API keys deactivated' : 'Subscription reactivated');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSuspending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-[#161616] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#6C5CE7]" />
            <span className="text-sm font-semibold text-white">Subscriber Details</span>
          </div>
          <button onClick={onClose} className="text-[#666] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-[#6C5CE7]" /></div>
        ) : !sub ? (
          <div className="p-8 text-center text-[#666] text-sm">Failed to load details.</div>
        ) : (
          <div className="p-6 space-y-5">
            {/* User + status */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#6C5CE7]/15 flex items-center justify-center border border-[#6C5CE7]/20">
                  <span className="text-base font-bold text-[#A78BFA]">{sub.user.name.charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{sub.user.name}</p>
                  <p className="text-xs text-[#666]">{sub.user.email}</p>
                  {sub.user.createdAt && (
                    <p className="text-xs text-[#444]">Member since {new Date(sub.user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</p>
                  )}
                </div>
              </div>
              <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border', STATUS_BADGE[sub.status] ?? STATUS_BADGE.ACTIVE)}>
                {sub.status}
              </span>
            </div>

            {/* API info */}
            <div className="bg-[#1A1A1A] border border-white/8 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-[#A78BFA]" />
                <span className="text-sm font-semibold text-white">{sub.api.name}</span>
                {sub.api.pricingLabel && <span className="text-xs text-[#6C5CE7] font-semibold">{sub.api.pricingLabel}</span>}
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#666]">Remaining quota</span>
                  <span className="font-mono text-white">{sub.remainingQuota.toLocaleString()} / {sub.totalQuota.toLocaleString()}</span>
                </div>
                <QuotaProgress used={sub.totalQuota - sub.remainingQuota} total={sub.totalQuota} size="sm" />
                <div className="flex gap-4 pt-1 text-xs text-[#555]">
                  <span>Original: {sub.originalQuota.toLocaleString()}</span>
                  <span>Subscribed: {new Date(sub.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>

            {/* API Keys */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Key className="w-3.5 h-3.5 text-[#555]" />
                <span className="text-xs font-semibold text-[#B0B0B0] uppercase tracking-wide">Active API Keys</span>
              </div>
              {sub.apiKeys.length === 0 ? (
                <p className="text-xs text-[#555] pl-5">No active keys</p>
              ) : (
                <div className="space-y-1.5">
                  {sub.apiKeys.map((k) => (
                    <div key={k.id} className="flex items-center justify-between bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2">
                      <div>
                        <p className="text-xs font-semibold text-white">{k.name}</p>
                        <p className="text-xs text-[#555] font-mono">{k.keyPrefix}••••{k.keyLastFour}</p>
                      </div>
                      {k.lastUsedAt && (
                        <div className="flex items-center gap-1 text-xs text-[#555]">
                          <Calendar className="w-3 h-3" />
                          {new Date(k.lastUsedAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-1">
              <button onClick={onClose}
                className="flex-1 bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white hover:border-white/20 py-2.5 rounded-xl text-sm transition-all">
                Close
              </button>
              {(sub.status === 'ACTIVE' || sub.status === 'SUSPENDED') && (
                <button onClick={toggleSuspend} disabled={suspending}
                  className={cn(
                    'flex-1 font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60',
                    sub.status === 'SUSPENDED'
                      ? 'bg-[#00B894]/80 hover:bg-[#00B894] text-white'
                      : 'bg-[#FDCB6E]/20 hover:bg-[#FDCB6E]/30 border border-[#FDCB6E]/30 text-[#FDCB6E]'
                  )}>
                  {suspending ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Processing…</>
                  ) : sub.status === 'SUSPENDED' ? (
                    <><PlayCircle className="w-4 h-4" /> Reactivate</>
                  ) : (
                    <><PauseCircle className="w-4 h-4" /> Suspend</>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Quota Adjustment Modal (Screen 15) ─────────────────────────────────────

function AdjustQuotaModal({
  subscriber,
  onClose,
  onAdjusted,
}: {
  subscriber: Subscriber;
  onClose:    () => void;
  onAdjusted: (updated: Subscriber) => void;
}) {
  const [type,   setType]   = useState<'ADD' | 'REMOVE' | 'SET' | 'RESET'>('ADD');
  const [amount, setAmount] = useState(1000);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const used    = subscriber.totalQuota - subscriber.remainingQuota;
  const preview = type === 'ADD'    ? subscriber.remainingQuota + amount
               :  type === 'REMOVE' ? Math.max(0, subscriber.remainingQuota - amount)
               :  type === 'SET'    ? amount
               :                     subscriber.originalQuota;

  const handleAdjust = async () => {
    if (!reason.trim()) { setError('Please provide a reason'); return; }
    if (type !== 'RESET' && (isNaN(amount) || amount < 0)) { setError('Enter a valid amount'); return; }
    setError(''); setSaving(true);
    try {
      const res  = await fetch(`/api/admin/subscribers/${subscriber.id}/adjust-quota`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, amount: type !== 'RESET' ? amount : undefined, reason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Adjustment failed');
      toast.success(`Quota: ${subscriber.remainingQuota.toLocaleString()} → ${preview.toLocaleString()} calls`);
      onAdjusted({ ...subscriber, ...(json.data ?? {}), remainingQuota: json.data?.remainingQuota ?? preview });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSaving(false);
    }
  };

  const typeConfig = {
    ADD:    { icon: TrendingUp,        color: 'text-[#00B894]', bg: 'bg-[#00B894]/10 border-[#00B894]/30',  label: 'Add quota' },
    REMOVE: { icon: TrendingDown,      color: 'text-[#D63031]', bg: 'bg-[#D63031]/10 border-[#D63031]/30',  label: 'Remove quota' },
    SET:    { icon: SlidersHorizontal, color: 'text-[#74B9FF]', bg: 'bg-[#0984E3]/10 border-[#0984E3]/30',  label: 'Set quota to' },
    RESET:  { icon: RefreshCcw,        color: 'text-[#A78BFA]', bg: 'bg-[#6C5CE7]/10 border-[#6C5CE7]/30',  label: 'Reset to original' },
  } as const;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-[#161616] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#6C5CE7]" />
            <span className="text-sm font-semibold text-white">Adjust Quota</span>
          </div>
          <button onClick={onClose} className="text-[#666] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Subscriber info */}
          <div className="bg-[#1A1A1A] border border-white/8 rounded-xl p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-[#6C5CE7]/15 flex items-center justify-center border border-[#6C5CE7]/20">
                <span className="text-sm font-bold text-[#A78BFA]">{subscriber.user.name.charAt(0)}</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-white">{subscriber.user.name}</p>
                <p className="text-xs text-[#666]">{subscriber.user.email} · {subscriber.api.name}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#666]">Current remaining</span>
                <span className="font-mono text-white">{subscriber.remainingQuota.toLocaleString()} / {subscriber.totalQuota.toLocaleString()}</span>
              </div>
              <QuotaProgress used={used} total={subscriber.totalQuota} size="sm" />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* Type selector */}
          <div>
            <p className="text-sm font-medium text-[#B0B0B0] mb-2">Adjustment type</p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.entries(typeConfig) as [keyof typeof typeConfig, typeof typeConfig[keyof typeof typeConfig]][]).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <button key={key} type="button" onClick={() => setType(key)}
                    className={cn('flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all text-left',
                      type === key ? cn(cfg.color, cfg.bg) : 'border-white/8 text-[#666] hover:border-white/15 hover:text-[#B0B0B0]')}>
                    <Icon className="w-4 h-4 shrink-0" />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          {type !== 'RESET' && (
            <div>
              <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">
                {type === 'ADD' ? 'Add (calls)' : type === 'REMOVE' ? 'Remove (calls)' : 'Set to (calls)'}
              </label>
              <input
                type="number" min={0} value={amount}
                onChange={(e) => setAmount(parseInt(e.target.value, 10) || 0)}
                className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
              />
            </div>
          )}

          <div className={cn('flex items-center justify-between text-sm px-4 py-3 rounded-xl border',
            preview > subscriber.remainingQuota ? 'bg-[#00B894]/8 border-[#00B894]/20 text-[#00B894]'
            : preview < subscriber.remainingQuota ? 'bg-[#D63031]/8 border-[#D63031]/20 text-[#FF7675]'
            : 'bg-white/5 border-white/10 text-[#B0B0B0]')}>
            <span>After adjustment</span>
            <span className="font-bold font-mono">
              {subscriber.remainingQuota.toLocaleString()} → {preview.toLocaleString()} calls
            </span>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Reason <span className="text-red-400">*</span></label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2}
              placeholder="e.g. Promotional credit, error compensation, tier upgrade…"
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all resize-none" />
          </div>

          <div className="flex gap-3">
            <button onClick={onClose}
              className="flex-1 bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white hover:border-white/20 py-2.5 rounded-xl text-sm transition-all">
              Cancel
            </button>
            <button onClick={handleAdjust} disabled={saving || !reason.trim()}
              className="flex-1 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Applying…</> : <><CheckCircle2 className="w-4 h-4" /> Apply</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

export default function SubscribersPage() {
  const [subs,       setSubs]       = useState<Subscriber[]>([]);
  const [total,      setTotal]      = useState(0);
  const [page,       setPage]       = useState(1);
  const [loading,    setLoading]    = useState(true);
  const [adjusting,  setAdjusting]  = useState<Subscriber | null>(null);
  const [detailing,  setDetailing]  = useState<string | null>(null);
  const [search,     setSearch]     = useState('');
  const [apiFilter,  setApiFilter]  = useState('');
  const [statusF,    setStatusF]    = useState('');
  const [apiOptions, setApiOptions] = useState<ApiOption[]>([]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchSubs = useCallback(async (pg = 1) => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(pg), limit: String(PAGE_SIZE) });
    if (apiFilter) params.set('apiId', apiFilter);
    if (statusF)   params.set('status', statusF);

    const res  = await fetch(`/api/admin/subscribers?${params}`);
    const json = await res.json();
    if (json.success) {
      setSubs(json.data.items);
      setTotal(json.data.total);

      // Accumulate API options for the filter dropdown
      const opts: ApiOption[] = json.data.items.map((s: Subscriber) => s.api);
      setApiOptions((prev) => {
        const combined = [...prev, ...opts];
        return combined.filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i);
      });
    }
    setLoading(false);
  }, [apiFilter, statusF]);

  useEffect(() => { setPage(1); fetchSubs(1); }, [fetchSubs]);

  const handlePageChange = (pg: number) => { setPage(pg); fetchSubs(pg); };

  const displayed = search
    ? subs.filter((s) =>
        s.user.name.toLowerCase().includes(search.toLowerCase()) ||
        s.user.email.toLowerCase().includes(search.toLowerCase()) ||
        s.api.name.toLowerCase().includes(search.toLowerCase()))
    : subs;

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="Subscribers" description={`${total.toLocaleString()} total subscription${total !== 1 ? 's' : ''}`} />
      </div>

      {/* Filters */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-4 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, email, API…"
              className="w-full bg-[#1A1A1A] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/40 transition-all" />
          </div>

          <select value={apiFilter} onChange={(e) => setApiFilter(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all">
            <option value="">All APIs</option>
            {apiOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>

          <select value={statusF} onChange={(e) => setStatusF(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all">
            <option value="">All statuses</option>
            {['ACTIVE', 'CANCELLED', 'SUSPENDED', 'PENDING'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        <div className="hidden md:grid grid-cols-[2fr_2fr_1fr_2fr_5rem_7rem] gap-3 px-5 py-2.5 border-b border-white/8 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
          <span>User</span><span>API</span><span>Status</span><span>Quota</span><span>Joined</span><span />
        </div>

        {loading ? (
          <div className="divide-y divide-white/5">{[...Array(8)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : displayed.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-[#555]">No subscribers found</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {displayed.map((sub) => {
              const used = sub.totalQuota - sub.remainingQuota;
              const pct  = sub.totalQuota > 0 ? Math.round((used / sub.totalQuota) * 100) : 0;
              return (
                <div key={sub.id} className="group grid grid-cols-1 md:grid-cols-[2fr_2fr_1fr_2fr_5rem_7rem] gap-3 px-5 py-4 items-center hover:bg-[#1A1A1A] transition-colors">
                  {/* User */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#6C5CE7]/10 flex items-center justify-center shrink-0 border border-[#6C5CE7]/20">
                      <span className="text-xs font-bold text-[#A78BFA]">{sub.user.name.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{sub.user.name}</p>
                      <p className="text-xs text-[#555] truncate">{sub.user.email}</p>
                    </div>
                  </div>

                  {/* API */}
                  <div className="hidden md:flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-[#555] shrink-0" />
                    <span className="text-sm text-[#B0B0B0] truncate">{sub.api.name}</span>
                  </div>

                  {/* Status */}
                  <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full border w-fit', STATUS_BADGE[sub.status] ?? STATUS_BADGE.ACTIVE)}>
                    {sub.status}
                  </span>

                  {/* Quota */}
                  <div className="hidden md:block">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#555]">{sub.remainingQuota.toLocaleString()} left</span>
                      <span className={cn('font-semibold', pct >= 90 ? 'text-[#D63031]' : pct >= 70 ? 'text-[#FDCB6E]' : 'text-[#00B894]')}>{pct}%</span>
                    </div>
                    <QuotaProgress used={used} total={sub.totalQuota} size="sm" />
                  </div>

                  {/* Joined */}
                  <span className="text-xs text-[#555] hidden md:block">
                    {new Date(sub.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                  </span>

                  {/* Actions */}
                  <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setDetailing(sub.id)}
                      title="View details"
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#74B9FF] hover:border-[#0984E3]/30 transition-all">
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setAdjusting(sub)}
                      title="Adjust quota"
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#A78BFA] hover:border-[#6C5CE7]/30 transition-all">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    {sub.status === 'ACTIVE' && (
                      <button
                        onClick={() => setDetailing(sub.id)}
                        title="Suspend subscription"
                        className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#FDCB6E] hover:border-[#FDCB6E]/30 transition-all">
                        <PauseCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {sub.status === 'SUSPENDED' && (
                      <button
                        onClick={() => setDetailing(sub.id)}
                        title="Reactivate subscription"
                        className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#00B894] hover:border-[#00B894]/30 transition-all">
                        <PlayCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/8">
            <span className="text-xs text-[#555]">Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()}</span>
            <div className="flex items-center gap-1.5">
              <button onClick={() => handlePageChange(page - 1)} disabled={page === 1}
                className="p-1.5 rounded border border-white/8 hover:border-white/15 text-[#666] hover:text-white disabled:opacity-30 transition-all">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pg: number;
                if (totalPages <= 5) pg = i + 1;
                else if (page <= 3)  pg = i + 1;
                else if (page >= totalPages - 2) pg = totalPages - 4 + i;
                else pg = page - 2 + i;
                return (
                  <button key={pg} onClick={() => handlePageChange(pg)}
                    className={cn('w-7 h-7 rounded text-xs font-medium transition-all',
                      pg === page ? 'bg-[#6C5CE7] text-white' : 'border border-white/8 text-[#666] hover:border-white/15 hover:text-white')}>
                    {pg}
                  </button>
                );
              })}
              <button onClick={() => handlePageChange(page + 1)} disabled={page === totalPages}
                className="p-1.5 rounded border border-white/8 hover:border-white/15 text-[#666] hover:text-white disabled:opacity-30 transition-all">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {adjusting && (
        <AdjustQuotaModal
          subscriber={adjusting}
          onClose={() => setAdjusting(null)}
          onAdjusted={(updated) => {
            setSubs((prev) => prev.map((s) => s.id === updated.id ? updated : s));
            setAdjusting(null);
          }}
        />
      )}

      {detailing && (
        <DetailModal
          subId={detailing}
          onClose={() => setDetailing(null)}
          onStatusChange={(id, newStatus) => {
            setSubs((prev) => prev.map((s) => s.id === id ? { ...s, status: newStatus } : s));
          }}
        />
      )}
    </div>
  );
}
