'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  ScrollText, Search, Download, X, ChevronLeft, ChevronRight,
  CheckCircle2, XCircle, AlertTriangle, Clock, Filter,
  AlertCircle, Copy, Loader2, ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonRow } from '@/components/ui/skeleton';
import { toast } from 'sonner';

// ── Types ──────────────────────────────────────────────────────────────────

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

interface ApiOption {
  id: string;
  name: string;
  slug: string;
}

// ── Constants ──────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: '',               label: 'All statuses'   },
  { value: 'SUCCESS',        label: 'Success'        },
  { value: 'FAILED',         label: 'Failed'         },
  { value: 'QUOTA_EXCEEDED', label: 'Quota exceeded' },
  { value: 'RATE_LIMITED',   label: 'Rate limited'   },
  { value: 'UNAUTHORIZED',   label: 'Unauthorized'   },
];

const STATUS_STYLES: Record<string, { badge: string; icon: React.ElementType; dot: string }> = {
  SUCCESS:        { badge: 'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/20',  icon: CheckCircle2,  dot: 'bg-[#00B894]'  },
  FAILED:         { badge: 'text-[#FF7675] bg-[#D63031]/10 border-[#D63031]/20',  icon: XCircle,       dot: 'bg-[#D63031]'  },
  QUOTA_EXCEEDED: { badge: 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20', icon: AlertTriangle,  dot: 'bg-[#FDCB6E]'  },
  RATE_LIMITED:   { badge: 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20', icon: AlertTriangle,  dot: 'bg-[#FDCB6E]'  },
  UNAUTHORIZED:   { badge: 'text-[#B2BEC3] bg-white/5 border-white/10',           icon: AlertCircle,   dot: 'bg-[#B2BEC3]'  },
};

const METHOD_COLORS: Record<string, string> = {
  GET:    'text-[#00B894] bg-[#00B894]/10',
  POST:   'text-[#74B9FF] bg-[#0984E3]/10',
  PUT:    'text-[#A78BFA] bg-[#6C5CE7]/10',
  DELETE: 'text-[#FF7675] bg-[#D63031]/10',
  PATCH:  'text-[#FD79A8] bg-[#FD79A8]/10',
};

const PAGE_SIZE = 20;

// ── Helpers ────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  return new Date(d).toLocaleString('en-US', {
    month:  'short', day:    'numeric',
    hour:   '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
}

function exportToCSV(logs: Log[]) {
  const HEADERS = ['Time', 'API', 'Endpoint', 'Method', 'Status', 'Status Code', 'Response Time (ms)', 'Quota Consumed', 'Error'];
  const rows = logs.map((l) => [
    formatDate(l.createdAt),
    l.api.name,
    l.endpoint,
    l.method,
    l.status,
    l.statusCode,
    l.responseTimeMs,
    l.quotaConsumed,
    l.errorMessage ?? '',
  ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));

  const csv = [HEADERS.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `api-logs-${Date.now()}.csv`; a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${logs.length} log entries`);
}

// ── Log Detail Modal ───────────────────────────────────────────────────────

function LogModal({ log, onClose }: { log: Log; onClose: () => void }) {
  const s = STATUS_STYLES[log.status] ?? STATUS_STYLES.FAILED;
  const StatusIcon = s.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#161616] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            <StatusIcon className={cn('w-5 h-5', s.badge.split(' ')[0])} />
            <div>
              <p className="text-sm font-semibold text-white">Request Detail</p>
              <p className="text-xs text-[#666] font-mono">{log.id}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#666] hover:text-white transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Status badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn('text-xs font-bold px-2.5 py-1 rounded-full border', s.badge)}>
              {log.status.replace('_', ' ')}
            </span>
            <span className={cn('text-xs font-bold font-mono px-2 py-0.5 rounded', METHOD_COLORS[log.method] ?? '')}>
              {log.method}
            </span>
            <span className={cn('text-xs font-mono px-2 py-0.5 rounded', log.statusCode < 400 ? 'text-[#00B894] bg-[#00B894]/10' : 'text-[#FF7675] bg-[#D63031]/10')}>
              {log.statusCode}
            </span>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'API',           value: log.api.name,                  mono: false },
              { label: 'Timestamp',     value: formatDate(log.createdAt),     mono: true  },
              { label: 'Endpoint',      value: log.endpoint,                  mono: true  },
              { label: 'Response time', value: `${log.responseTimeMs} ms`,    mono: true  },
              { label: 'Quota consumed',value: `${log.quotaConsumed} call${log.quotaConsumed !== 1 ? 's' : ''}`, mono: false },
            ].map(({ label, value, mono }) => (
              <div key={label}>
                <p className="text-[10px] uppercase tracking-wider text-[#555] mb-1">{label}</p>
                <p className={cn('text-sm text-white break-all', mono && 'font-mono text-xs')}>{value}</p>
              </div>
            ))}
          </div>

          {/* Error message */}
          {log.errorMessage && (
            <div className="bg-[#D63031]/8 border border-[#D63031]/20 rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#D63031] mb-1.5">Error</p>
              <p className="text-xs text-[#FF7675] font-mono break-all">{log.errorMessage}</p>
            </div>
          )}

          {/* Copy ID */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/8">
            <code className="text-xs font-mono text-[#555] flex-1 truncate">{log.id}</code>
            <button
              onClick={() => { navigator.clipboard.writeText(log.id); toast.success('Log ID copied'); }}
              className="text-xs text-[#555] hover:text-[#A78BFA] flex items-center gap-1 transition-colors"
            >
              <Copy className="w-3.5 h-3.5" /> Copy ID
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Logs Page ─────────────────────────────────────────────────────────

export default function LogsPage() {
  const [logs,        setLogs]        = useState<Log[]>([]);
  const [total,       setTotal]       = useState(0);
  const [page,        setPage]        = useState(1);
  const [loading,     setLoading]     = useState(true);
  const [selectedLog, setSelectedLog] = useState<Log | null>(null);

  // Filters
  const [apiFilter,    setApiFilter]    = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate,    setStartDate]    = useState('');
  const [endDate,      setEndDate]      = useState('');
  const [search,       setSearch]       = useState('');
  const [apiOptions,   setApiOptions]   = useState<ApiOption[]>([]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Fetch subscriptions for API dropdown
  useEffect(() => {
    fetch('/api/subscriptions')
      .then((r) => r.json())
      .then((j) => {
        if (j.success) {
          const opts: ApiOption[] = j.data.map((s: { api: { id: string; name: string; slug: string } }) => s.api);
          const unique = opts.filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i);
          setApiOptions(unique);
        }
      })
      .catch(() => {});
  }, []);

  const fetchLogs = useCallback(async (pg = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pg), limit: String(PAGE_SIZE) });
      if (apiFilter)    params.set('apiId',     apiFilter);
      if (statusFilter) params.set('status',    statusFilter);
      if (startDate)    params.set('startDate', startDate);
      if (endDate)      params.set('endDate',   endDate);

      const res  = await fetch(`/api/dashboard/logs?${params}`);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data.items);
        setTotal(json.data.total);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFilter, statusFilter, startDate, endDate]);

  useEffect(() => { setPage(1); fetchLogs(1); }, [fetchLogs]);

  const handlePageChange = (pg: number) => { setPage(pg); fetchLogs(pg); };

  // Client-side search filter (on top of server results)
  const displayed = search
    ? logs.filter((l) => l.endpoint.includes(search) || l.api.name.toLowerCase().includes(search.toLowerCase()))
    : logs;

  const activeFilters = [apiFilter, statusFilter, startDate, endDate].filter(Boolean).length;

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader
          title="Request Logs"
          description={`${total.toLocaleString()} total API call${total !== 1 ? 's' : ''}`}
        />
        <button
          onClick={() => exportToCSV(logs)}
          disabled={logs.length === 0}
          className="flex items-center gap-2 bg-[#121212] border border-white/10 hover:border-[#6C5CE7]/40 text-[#B0B0B0] hover:text-white px-4 py-2 rounded-lg text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          Export CSV ({logs.length})
        </button>
      </div>

      {/* ── Filter Bar ─────────────────────────────────────────────────── */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-4 mb-5 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-[#555] shrink-0" />
          <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">Filters</span>
          {activeFilters > 0 && (
            <span className="text-xs bg-[#6C5CE7]/15 text-[#A78BFA] px-2 py-0.5 rounded-full">{activeFilters} active</span>
          )}
          {activeFilters > 0 && (
            <button
              onClick={() => { setApiFilter(''); setStatusFilter(''); setStartDate(''); setEndDate(''); setSearch(''); }}
              className="ml-auto text-xs text-[#555] hover:text-[#B0B0B0] flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" /> Clear all
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search endpoint…"
              className="w-full bg-[#1A1A1A] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
            />
          </div>

          {/* API filter */}
          <select
            value={apiFilter}
            onChange={(e) => setApiFilter(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
          >
            <option value="">All APIs</option>
            {apiOptions.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          {/* Date range */}
          <div className="flex gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="flex-1 min-w-0 bg-[#1A1A1A] border border-white/8 rounded-lg px-2 py-2 text-xs text-[#B0B0B0] focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
              title="From date"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="flex-1 min-w-0 bg-[#1A1A1A] border border-white/8 rounded-lg px-2 py-2 text-xs text-[#B0B0B0] focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
              title="To date"
            />
          </div>
        </div>
      </div>

      {/* ── Log Table ──────────────────────────────────────────────────── */}
      <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[auto_6rem_7rem_1fr_3.5rem_5rem_5.5rem_4.5rem] gap-2 px-5 py-2.5 border-b border-white/8 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
          <span>Status</span>
          <span>Method</span>
          <span>API</span>
          <span>Endpoint</span>
          <span className="text-right">SC</span>
          <span className="text-right">Latency</span>
          <span className="text-right">Quota</span>
          <span className="text-right">Time</span>
        </div>

        {loading ? (
          <div className="divide-y divide-white/5">
            {[...Array(10)].map((_, i) => <SkeletonRow key={i} />)}
          </div>
        ) : displayed.length === 0 ? (
          <div className="py-20 text-center">
            <ScrollText className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-white mb-1">No logs found</p>
            <p className="text-xs text-[#555]">
              {activeFilters > 0 ? 'Try adjusting your filters' : 'Make your first API call to see logs here'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {displayed.map((log) => {
              const s = STATUS_STYLES[log.status] ?? STATUS_STYLES.FAILED;
              const m = METHOD_COLORS[log.method] ?? '';

              return (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="grid grid-cols-[auto_6rem_7rem_1fr_3.5rem_5rem_5.5rem_4.5rem] gap-2 px-5 py-3 hover:bg-[#1A1A1A] cursor-pointer transition-colors items-center text-xs"
                >
                  {/* Status dot + badge */}
                  <div className="flex items-center gap-1.5">
                    <div className={cn('w-2 h-2 rounded-full shrink-0', s.dot)} />
                    <span className={cn('hidden sm:block text-[10px] font-semibold px-1.5 py-0.5 rounded-full border', s.badge)}>
                      {log.status.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Method */}
                  <span className={cn('text-[10px] font-bold font-mono px-1.5 py-0.5 rounded w-fit', m)}>
                    {log.method}
                  </span>

                  {/* API */}
                  <span className="text-[#666] truncate">{log.api.name}</span>

                  {/* Endpoint */}
                  <span className="text-[#B0B0B0] font-mono truncate">{log.endpoint}</span>

                  {/* Status code */}
                  <span className={cn('text-right font-mono font-semibold', log.statusCode < 400 ? 'text-[#00B894]' : 'text-[#FF7675]')}>
                    {log.statusCode}
                  </span>

                  {/* Response time */}
                  <span className={cn('text-right font-mono', log.responseTimeMs > 500 ? 'text-[#FDCB6E]' : 'text-[#666]')}>
                    {log.responseTimeMs}ms
                  </span>

                  {/* Quota consumed */}
                  <span className="text-right text-[#666]">{log.quotaConsumed} call</span>

                  {/* Timestamp */}
                  <span className="text-right text-[#555] truncate" title={formatDate(log.createdAt)}>
                    {formatDate(log.createdAt).split(',')[1]?.trim() ?? formatDate(log.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Pagination ─────────────────────────────────────────────── */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/8">
            <span className="text-xs text-[#555]">
              Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 1}
                className="p-1.5 rounded border border-white/8 hover:border-white/15 text-[#666] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pg: number;
                if (totalPages <= 5) pg = i + 1;
                else if (page <= 3)  pg = i + 1;
                else if (page >= totalPages - 2) pg = totalPages - 4 + i;
                else pg = page - 2 + i;
                return (
                  <button
                    key={pg}
                    onClick={() => handlePageChange(pg)}
                    className={cn(
                      'w-7 h-7 rounded text-xs font-medium transition-all',
                      pg === page
                        ? 'bg-[#6C5CE7] text-white'
                        : 'border border-white/8 text-[#666] hover:border-white/15 hover:text-white'
                    )}
                  >
                    {pg}
                  </button>
                );
              })}

              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={page === totalPages}
                className="p-1.5 rounded border border-white/8 hover:border-white/15 text-[#666] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Log Detail Modal ────────────────────────────────────────────── */}
      {selectedLog && (
        <LogModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </div>
  );
}
