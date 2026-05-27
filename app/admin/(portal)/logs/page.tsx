'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Search, ChevronLeft, ChevronRight,
  Zap, CheckCircle2, XCircle, AlertTriangle, Clock, Filter,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonRow } from '@/components/ui/skeleton';

interface Log {
  id:             string;
  method:         string;
  status:         string;
  responseTimeMs: number | null;
  ipAddress:      string | null;
  createdAt:      string;
  user: { id: string; name: string; email: string } | null;
  api:  { id: string; name: string; slug: string } | null;
}

const PAGE_SIZE = 50;

const STATUS_CONFIG: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  SUCCESS:        { icon: CheckCircle2,  color: 'text-[#00B894]', bg: 'bg-[#00B894]/10' },
  FAILED:         { icon: XCircle,       color: 'text-[#D63031]', bg: 'bg-[#D63031]/10' },
  QUOTA_EXCEEDED: { icon: AlertTriangle, color: 'text-[#FDCB6E]', bg: 'bg-[#FDCB6E]/10' },
  UNAUTHORIZED:   { icon: AlertTriangle, color: 'text-[#B2BEC3]', bg: 'bg-white/5'      },
  RATE_LIMITED:   { icon: Clock,         color: 'text-[#FDCB6E]', bg: 'bg-[#FDCB6E]/10' },
};

const METHOD_COLOR: Record<string, string> = {
  GET:    'text-[#00B894] bg-[#00B894]/10',
  POST:   'text-[#A78BFA] bg-[#6C5CE7]/10',
  PUT:    'text-[#74B9FF] bg-[#0984E3]/10',
  PATCH:  'text-[#74B9FF] bg-[#0984E3]/10',
  DELETE: 'text-[#FF7675] bg-[#D63031]/10',
};

export default function AdminLogsPage() {
  const [logs,    setLogs]    = useState<Log[]>([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  const [search,  setSearch]  = useState('');
  const [statusF, setStatusF] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo,   setDateTo]   = useState('');

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchLogs = useCallback(async (pg = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(pg), limit: String(PAGE_SIZE) });
      if (statusF)  params.set('status',    statusF);
      if (dateFrom) params.set('startDate', dateFrom);
      if (dateTo)   params.set('endDate',   dateTo);

      const res  = await fetch(`/api/admin/logs?${params}`);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data.items);
        setTotal(json.data.total);
      } else {
        setError(json.error ?? 'Failed to load logs');
      }
    } catch {
      setError('Network error — could not reach server');
    } finally {
      setLoading(false);
    }
  }, [statusF, dateFrom, dateTo]);

  useEffect(() => { setPage(1); fetchLogs(1); }, [fetchLogs]);

  const handlePageChange = (pg: number) => { setPage(pg); fetchLogs(pg); };

  // Client-side user/API search on current page
  const displayed = search
    ? logs.filter((l) =>
        l.user?.email?.toLowerCase().includes(search.toLowerCase()) ||
        l.user?.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.api?.name?.toLowerCase().includes(search.toLowerCase()) ||
        l.api?.slug?.toLowerCase().includes(search.toLowerCase()))
    : logs;

  function formatTime(date: string) {
    return new Date(date).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="System Logs" description={`${total.toLocaleString()} total request${total !== 1 ? 's' : ''} across all users`} />
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-5 flex items-center justify-between gap-4">
          <span className="text-red-400 text-sm">{error}</span>
          <button onClick={() => fetchLogs(page)} className="text-xs text-red-300 hover:text-red-200 underline shrink-0">Retry</button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-4 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user or API…"
              className="w-full bg-[#1A1A1A] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/40 transition-all" />
          </div>

          <select value={statusF} onChange={(e) => setStatusF(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all">
            <option value="">All statuses</option>
            {['SUCCESS', 'FAILED', 'QUOTA_EXCEEDED', 'UNAUTHORIZED', 'RATE_LIMITED'].map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#555] shrink-0" />
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="flex-1 bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all" />
          </div>

          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
            className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/40 transition-all" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        <div className="hidden lg:grid grid-cols-[7rem_1fr_1fr_5rem_5rem_6rem] gap-3 px-5 py-2.5 border-b border-white/8 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
          <span>Time</span>
          <span>User</span>
          <span>API</span>
          <span>Status</span>
          <span>Resp. ms</span>
          <span>IP</span>
        </div>

        {loading ? (
          <div className="divide-y divide-white/5">{[...Array(10)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : displayed.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-[#555]">No logs found</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {displayed.map((log) => {
              const sc = STATUS_CONFIG[log.status] ?? STATUS_CONFIG.FAILED;
              const Icon = sc.icon;
              return (
                <div key={log.id} className="grid grid-cols-1 lg:grid-cols-[7rem_1fr_1fr_5rem_5rem_6rem] gap-3 px-5 py-3.5 hover:bg-[#1A1A1A] transition-colors items-center">
                  {/* Time */}
                  <span className="text-[10px] text-[#555] font-mono">{formatTime(log.createdAt)}</span>

                  {/* User */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-full bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                      <span className="text-[9px] font-bold text-[#A78BFA]">
                        {log.user?.name?.charAt(0).toUpperCase() ?? '?'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{log.user?.name ?? 'Unknown'}</p>
                      <p className="text-[10px] text-[#555] truncate">{log.user?.email ?? ''}</p>
                    </div>
                  </div>

                  {/* API */}
                  <div className="hidden lg:flex items-center gap-2 min-w-0">
                    {log.api && (
                      <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0', METHOD_COLOR[log.method] ?? METHOD_COLOR.GET)}>
                        {log.method}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-[#B0B0B0] truncate">{log.api?.name ?? '—'}</p>
                      <p className="text-[10px] text-[#555] font-mono truncate">/{log.api?.slug ?? ''}</p>
                    </div>
                  </div>

                  {/* Status */}
                  <div className={cn('hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-lg w-fit', sc.bg)}>
                    <Icon className={cn('w-3 h-3', sc.color)} />
                    <span className={cn('text-[10px] font-bold', sc.color)}>
                      {log.status === 'QUOTA_EXCEEDED' ? '429' : log.status === 'UNAUTHORIZED' ? '401' : log.status === 'SUCCESS' ? '200' : '500'}
                    </span>
                  </div>

                  {/* Response time */}
                  <span className="hidden lg:block text-xs font-mono text-[#B0B0B0]">
                    {log.responseTimeMs != null ? `${log.responseTimeMs}ms` : '—'}
                  </span>

                  {/* IP */}
                  <span className="hidden lg:block text-[10px] text-[#555] font-mono truncate">
                    {log.ipAddress ?? '—'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/8">
            <span className="text-xs text-[#555]">
              Showing {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, total)} of {total.toLocaleString()}
            </span>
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
    </div>
  );
}
