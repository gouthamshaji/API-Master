'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Users, Search, ChevronLeft, ChevronRight,
  Zap, BarChart3, Calendar, Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonRow } from '@/components/ui/skeleton';

interface User {
  id:          string;
  name:        string;
  email:       string;
  isActive:    boolean;
  createdAt:   string;
  lastLoginAt: string | null;
  _count: {
    subscriptions: number;
    requestLogs:   number;
  };
}

const PAGE_SIZE = 30;

export default function AdminUsersPage() {
  const [users,   setUsers]   = useState<User[]>([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [search,  setSearch]  = useState('');
  const [error,   setError]   = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchUsers = useCallback(async (pg = 1, q = search) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(pg), limit: String(PAGE_SIZE) });
      if (q) params.set('search', q);
      const res  = await fetch(`/api/admin/users?${params}`);
      const json = await res.json();
      if (json.success) {
        setUsers(json.data.items);
        setTotal(json.data.total);
      } else {
        setError(json.error ?? 'Failed to load users');
      }
    } catch {
      setError('Network error — could not reach server');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { fetchUsers(1, search); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePageChange = (pg: number) => { setPage(pg); fetchUsers(pg); };

  function timeAgo(date: string | null) {
    if (!date) return 'Never';
    const diff = Date.now() - new Date(date).getTime();
    if (diff < 60_000)    return 'Just now';
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`;
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="All Users" description={`${total.toLocaleString()} registered user${total !== 1 ? 's' : ''}`} />
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-5 flex items-center justify-between gap-4">
          <span className="text-red-400 text-sm">{error}</span>
          <button onClick={() => fetchUsers(page)} className="text-xs text-red-300 hover:text-red-200 underline shrink-0">Retry</button>
        </div>
      )}

      {/* Search */}
      <div className="mb-5">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name or email…"
            className="w-full bg-[#121212] border border-white/8 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/40 transition-all"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
        <div className="hidden md:grid grid-cols-[2fr_2fr_6rem_6rem_7rem_7rem] gap-3 px-5 py-2.5 border-b border-white/8 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
          <span>User</span>
          <span>Email</span>
          <span>Subs (active)</span>
          <span>Calls (30d)</span>
          <span>Last login</span>
          <span>Joined</span>
        </div>

        {loading ? (
          <div className="divide-y divide-white/5">{[...Array(8)].map((_, i) => <SkeletonRow key={i} />)}</div>
        ) : users.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
            <p className="text-sm text-[#555]">{search ? 'No users match your search' : 'No users yet'}</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {users.map((user) => (
              <div key={user.id}
                className="group grid grid-cols-1 md:grid-cols-[2fr_2fr_6rem_6rem_7rem_7rem] gap-3 px-5 py-4 items-center hover:bg-[#1A1A1A] transition-colors">

                {/* Avatar + Name */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#6C5CE7]/10 flex items-center justify-center shrink-0 border border-[#6C5CE7]/20">
                    <span className="text-xs font-bold text-[#A78BFA]">{user.name.charAt(0).toUpperCase()}</span>
                  </div>
                  <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                </div>

                {/* Email */}
                <p className="text-sm text-[#666] truncate hidden md:block">{user.email}</p>

                {/* Active Subscriptions */}
                <div className="hidden md:flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-[#555]" />
                  <span className={cn(
                    'text-sm font-semibold',
                    user._count.subscriptions > 0 ? 'text-[#00B894]' : 'text-[#555]'
                  )}>
                    {user._count.subscriptions}
                  </span>
                </div>

                {/* Calls 30d */}
                <div className="hidden md:flex items-center gap-1.5">
                  <BarChart3 className="w-3 h-3 text-[#555]" />
                  <span className="text-sm text-[#B0B0B0]">{user._count.requestLogs.toLocaleString()}</span>
                </div>

                {/* Last login */}
                <div className="hidden md:flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#555]" />
                  <span className="text-xs text-[#666]">{timeAgo(user.lastLoginAt)}</span>
                </div>

                {/* Joined */}
                <div className="hidden md:flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-[#555]" />
                  <span className="text-xs text-[#666]">
                    {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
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

      {/* Link to subscribers for their purchases */}
      <p className="text-xs text-[#555] mt-4 text-center">
        To view a user&apos;s purchases and quota, visit{' '}
        <Link href="/admin/subscribers" className="text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
          Subscriber Management →
        </Link>
      </p>
    </div>
  );
}
