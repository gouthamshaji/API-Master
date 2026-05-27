'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus, Edit, Trash2, Eye, EyeOff, Loader2, AlertTriangle,
  CheckCircle2, X, Search, Zap, Users, BarChart3, RefreshCw, ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonRow } from '@/components/ui/skeleton';
import { toast } from 'sonner';

interface Api {
  id:            string;
  name:          string;
  slug:          string;
  status:        string;
  pricingLabel:  string;
  quotaPackSize: number;
  version:       string;
  createdAt:     string;
  category:      { id: string; name: string; slug: string } | null;
  _count:        { subscriptions: number; requestLogs: number };
}

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  PUBLISHED: { badge: 'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/20', dot: 'bg-[#00B894]' },
  DRAFT:     { badge: 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20', dot: 'bg-[#FDCB6E]' },
  ARCHIVED:  { badge: 'text-[#555] bg-white/5 border-white/10',             dot: 'bg-[#555]'     },
};

function DeleteModal({ api, onClose, onDeleted, onArchived }: {
  api: Api; onClose: () => void; onDeleted: (id: string) => void; onArchived: (id: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const hasSubscribers = api._count.subscriptions > 0;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res  = await fetch(`/api/admin/apis/${api.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Delete failed');
      toast.success(`"${api.name}" deleted`);
      onDeleted(api.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-[#161616] border border-red-500/20 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="p-6 space-y-4">
          <div className={cn('w-14 h-14 rounded-full flex items-center justify-center mx-auto border',
            hasSubscribers ? 'bg-amber-500/10 border-amber-500/20' : 'bg-red-500/10 border-red-500/20')}>
            {hasSubscribers ? <AlertTriangle className="w-7 h-7 text-amber-400" /> : <Trash2 className="w-7 h-7 text-red-400" />}
          </div>

          {hasSubscribers ? (
            <>
              <div className="text-center">
                <p className="text-base font-bold text-white mb-2">Cannot Delete &quot;{api.name}&quot;</p>
                <p className="text-sm text-amber-300 font-semibold mb-1">
                  {api._count.subscriptions} active subscriber{api._count.subscriptions !== 1 ? 's' : ''}
                </p>
                <p className="text-sm text-[#666]">
                  APIs with active subscribers cannot be deleted. Archive the API instead to hide it from the marketplace while preserving subscriber access.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={onClose}
                  className="bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white py-2.5 rounded-xl text-sm transition-all">
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    setDeleting(true);
                    try {
                      const res  = await fetch(`/api/admin/apis/${api.id}/archive`, { method: 'POST' });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error ?? 'Archive failed');
                      toast.success(`"${api.name}" archived — hidden from marketplace, subscribers keep access`);
                      onArchived(api.id);
                      onClose();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : 'Archive failed');
                    } finally { setDeleting(false); }
                  }}
                  disabled={deleting}
                  className="bg-amber-500/80 hover:bg-amber-500 text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <EyeOff className="w-4 h-4" />}
                  Archive instead
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-center">
                <p className="text-base font-bold text-white mb-1">Delete &quot;{api.name}&quot;?</p>
                <p className="text-sm text-[#666]">This action cannot be undone. No active subscribers — safe to delete.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={onClose}
                  className="bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white py-2.5 rounded-xl text-sm transition-all">
                  Cancel
                </button>
                <button onClick={handleDelete} disabled={deleting}
                  className="bg-red-500/80 hover:bg-red-500 text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60">
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Delete API
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminApisPage() {
  const [apis,      setApis]      = useState<Api[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [statusF,   setStatusF]   = useState('');
  const [deleting,  setDeleting]  = useState<Api | null>(null);
  const [publishing,setPublishing] = useState<string | null>(null);

  const fetchApis = useCallback(async () => {
    setLoading(true);
    const res  = await fetch('/api/admin/apis');
    const json = await res.json();
    if (json.success) setApis(json.data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchApis(); }, [fetchApis]);

  const togglePublish = async (api: Api) => {
    const publish = api.status !== 'PUBLISHED';
    setPublishing(api.id);
    try {
      const res  = await fetch(`/api/admin/apis/${api.id}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setApis((prev) => prev.map((a) => a.id === api.id ? { ...a, status: json.data.status } : a));
      toast.success(`"${api.name}" ${publish ? 'published' : 'unpublished'}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setPublishing(null);
    }
  };

  const filtered = apis.filter((a) => {
    if (statusF && a.status !== statusF) return false;
    if (search && !a.name.toLowerCase().includes(search.toLowerCase()) &&
        !a.slug.includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="Manage APIs" description={`${apis.length} total API${apis.length !== 1 ? 's' : ''}`} />
        <div className="flex items-center gap-2">
          <button onClick={fetchApis} className="p-2 rounded-lg border border-white/8 hover:border-white/15 text-[#666] hover:text-white transition-all">
            <RefreshCw className="w-4 h-4" />
          </button>
          <Link href="/admin/apis/new"
            className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all shadow-[0_0_16px_rgba(108,92,231,0.25)]">
            <Plus className="w-4 h-4" /> New API
          </Link>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search APIs…"
            className="w-full bg-[#121212] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/40 transition-all" />
        </div>
        {(['', 'PUBLISHED', 'DRAFT', 'ARCHIVED'] as const).map((s) => (
          <button key={s} onClick={() => setStatusF(s)}
            className={cn('text-xs font-medium px-3 py-1.5 rounded-full border transition-all',
              statusF === s ? 'bg-[#6C5CE7] border-[#6C5CE7] text-white' : 'border-white/10 text-[#666] hover:border-white/20 hover:text-[#B0B0B0]')}>
            {s || 'All'}
          </button>
        ))}
      </div>

      <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        {/* Table header */}
        <div className="hidden md:grid grid-cols-[2fr_8rem_6rem_6rem_6rem_5rem_7rem] gap-3 px-5 py-2.5 border-b border-white/8 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
          <span>API</span><span>Category</span><span>Status</span><span>Subs</span><span>Calls 30d</span><span>Price</span><span />
        </div>

        {loading ? (
          <div className="divide-y divide-white/5">{[...Array(5)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Zap className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm font-semibold text-white mb-1">{apis.length === 0 ? 'No APIs yet' : 'No matching APIs'}</p>
            <Link href="/admin/apis/new" className="text-sm text-[#6C5CE7] hover:text-[#A78BFA]">Create your first API →</Link>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((api) => {
              const s = STATUS_STYLES[api.status] ?? STATUS_STYLES.DRAFT;
              const isPublishing = publishing === api.id;
              return (
                <div key={api.id} className="group grid grid-cols-1 md:grid-cols-[2fr_8rem_6rem_6rem_6rem_5rem_7rem] gap-3 px-5 py-4 items-center hover:bg-[#1A1A1A] transition-colors">
                  {/* API info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                      <Zap className="w-3.5 h-3.5 text-[#A78BFA]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{api.name}</p>
                      <p className="text-xs text-[#555] font-mono truncate">/{api.slug} · v{api.version}</p>
                    </div>
                  </div>

                  <span className="text-xs text-[#666] truncate hidden md:block">{api.category?.name ?? '—'}</span>

                  <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-full border w-fit', s.badge)}>{api.status}</span>

                  <div className="flex items-center gap-1 text-xs text-[#B0B0B0] hidden md:flex">
                    <Users className="w-3 h-3 text-[#555]" />
                    {api._count.subscriptions}
                  </div>

                  <div className="flex items-center gap-1 text-xs text-[#B0B0B0] hidden md:flex">
                    <BarChart3 className="w-3 h-3 text-[#555]" />
                    {api._count.requestLogs.toLocaleString()}
                  </div>

                  <span className="text-xs font-semibold text-[#6C5CE7] hidden md:block">{api.pricingLabel}</span>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity justify-end">
                    <Link href={`/marketplace/${api.slug}`} target="_blank"
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#B0B0B0] hover:border-white/20 transition-all" title="View public page">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <Link href={`/admin/apis/${api.id}/analytics`}
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#A78BFA] hover:border-[#6C5CE7]/30 transition-all" title="Analytics">
                      <BarChart3 className="w-3.5 h-3.5" />
                    </Link>
                    <Link href={`/admin/apis/${api.id}/edit`}
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#74B9FF] hover:border-[#0984E3]/30 transition-all" title="Edit">
                      <Edit className="w-3.5 h-3.5" />
                    </Link>
                    <button onClick={() => togglePublish(api)} disabled={isPublishing}
                      className="p-1.5 rounded border border-white/10 text-[#666] hover:text-[#00B894] hover:border-[#00B894]/30 transition-all disabled:opacity-50" title={api.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}>
                      {isPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : api.status === 'PUBLISHED' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button onClick={() => setDeleting(api)}
                      className={cn('p-1.5 rounded border transition-all',
                        api._count.subscriptions > 0
                          ? 'border-amber-500/20 text-amber-500/60 cursor-not-allowed' // visually disabled for delete
                          : 'border-white/10 text-[#666] hover:text-red-400 hover:border-red-500/30'
                      )} title={api._count.subscriptions > 0 ? `Cannot delete: ${api._count.subscriptions} subscriber(s)` : 'Delete'}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {deleting && (
        <DeleteModal
          api={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(id) => { setApis((p) => p.filter((a) => a.id !== id)); setDeleting(null); }}
          onArchived={(id) => { setApis((p) => p.map((a) => a.id === id ? { ...a, status: 'ARCHIVED' } : a)); setDeleting(null); }}
        />
      )}
    </div>
  );
}
