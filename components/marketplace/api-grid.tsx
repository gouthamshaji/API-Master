'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Search, SlidersHorizontal, X, ChevronDown,
  Database, Bot, Coins, MessageSquare, MapPin,
  BarChart3, Cloud, Wrench, Activity, Shield, Zap,
  ArrowRight, CheckCircle2, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { QuotaProgress } from '@/components/ui/quota-progress';
import { SkeletonCard } from '@/components/ui/skeleton';

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'Data':          Database,
  'AI':            Bot,
  'Finance':       Coins,
  'Communication': MessageSquare,
  'Location':      MapPin,
  'Analytics':     BarChart3,
  'Weather':       Cloud,
  'Utility':       Wrench,
  'Health':        Activity,
  'Security':      Shield,
};

const CATEGORY_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  'Data':          { text: 'text-[#74B9FF]',  bg: 'bg-[#74B9FF]/10',  border: 'border-[#74B9FF]/20'  },
  'AI':            { text: 'text-[#A78BFA]',  bg: 'bg-[#A78BFA]/10',  border: 'border-[#A78BFA]/20'  },
  'Finance':       { text: 'text-[#00B894]',  bg: 'bg-[#00B894]/10',  border: 'border-[#00B894]/20'  },
  'Communication': { text: 'text-[#FD79A8]',  bg: 'bg-[#FD79A8]/10',  border: 'border-[#FD79A8]/20'  },
  'Location':      { text: 'text-[#FDCB6E]',  bg: 'bg-[#FDCB6E]/10',  border: 'border-[#FDCB6E]/20'  },
  'Analytics':     { text: 'text-[#0984E3]',  bg: 'bg-[#0984E3]/10',  border: 'border-[#0984E3]/20'  },
  'Weather':       { text: 'text-[#74B9FF]',  bg: 'bg-[#74B9FF]/10',  border: 'border-[#74B9FF]/20'  },
  'Utility':       { text: 'text-[#B0B0B0]',  bg: 'bg-white/5',       border: 'border-white/10'       },
  'Health':        { text: 'text-[#FD79A8]',  bg: 'bg-[#FD79A8]/10',  border: 'border-[#FD79A8]/20'  },
  'Security':      { text: 'text-[#00B894]',  bg: 'bg-[#00B894]/10',  border: 'border-[#00B894]/20'  },
};

const SORT_OPTIONS = [
  { value: 'newest',     label: 'Newest first'   },
  { value: 'popular',    label: 'Most popular'   },
  { value: 'price_asc',  label: 'Price: low → high' },
  { value: 'price_desc', label: 'Price: high → low' },
];

interface Category {
  id: string;
  name: string;
  slug: string;
  _count: { apis: number };
}

interface ApiItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: { name: string; slug: string } | null;
  quotaPackSize: number;
  pricingLabel: string;
  subscriberCount: number;
  isSubscribed?: boolean;
}

interface ApiGridProps {
  initialApis: ApiItem[];
  categories: Category[];
  initialTotal: number;
}

function ApiCardGrid({ api }: { api: ApiItem }) {
  const cat = api.category?.name ?? '';
  const colors = CATEGORY_COLORS[cat] ?? { text: 'text-[#B0B0B0]', bg: 'bg-white/5', border: 'border-white/10' };
  const Icon = CATEGORY_ICONS[cat] ?? Zap;

  return (
    <Link
      href={`/marketplace/${api.slug}`}
      className="group relative flex flex-col gap-4 bg-[#121212] border border-white/8 rounded-xl p-5 transition-all duration-200 hover:border-white/15 hover:-translate-y-0.5 hover:shadow-[0_8px_28px_rgba(0,0,0,0.5)]"
    >
      {/* Gradient shimmer on hover */}
      <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#6C5CE7]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border', colors.bg, colors.border)}>
            <Icon className={cn('w-5 h-5', colors.text)} />
          </div>
          <div>
            <h3 className="font-semibold text-white text-[14px] leading-tight group-hover:text-[#A78BFA] transition-colors line-clamp-1">
              {api.name}
            </h3>
            {api.category && (
              <span className={cn('text-xs mt-0.5 block', colors.text)}>{api.category.name}</span>
            )}
          </div>
        </div>
        {api.isSubscribed && (
          <span className="shrink-0 flex items-center gap-1 text-[10px] font-semibold text-[#00B894] bg-[#00B894]/10 border border-[#00B894]/20 px-1.5 py-0.5 rounded-full">
            <CheckCircle2 className="w-2.5 h-2.5" /> Active
          </span>
        )}
      </div>

      {/* Description */}
      <p className="text-sm text-[#B0B0B0] leading-relaxed line-clamp-2 flex-1">
        {api.description}
      </p>

      {/* Subscribers */}
      {api.subscriberCount > 0 && (
        <div className="flex items-center gap-1.5">
          <div className="flex -space-x-1">
            {[...Array(Math.min(3, api.subscriberCount))].map((_, i) => (
              <div key={i} className="w-5 h-5 rounded-full bg-[#6C5CE7]/20 border border-[#121212] flex items-center justify-center">
                <span className="text-[8px] font-bold text-[#A78BFA]">{String.fromCharCode(65 + i)}</span>
              </div>
            ))}
          </div>
          <span className="text-xs text-[#666]">{api.subscriberCount.toLocaleString()} subscribers</span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/8">
        <div>
          <span className="text-[#6C5CE7] font-bold text-base">{api.pricingLabel}</span>
          <span className="text-[10px] text-[#666] ml-1.5">{api.quotaPackSize.toLocaleString()} calls</span>
        </div>
        <span className="flex items-center gap-1 text-xs text-[#666] group-hover:text-[#A78BFA] transition-colors font-medium">
          View <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}

export function ApiGrid({ initialApis, categories, initialTotal }: ApiGridProps) {
  const searchParams  = useSearchParams();
  const router        = useRouter();
  const urlSearch     = searchParams.get('search') ?? '';

  const [apis, setApis]     = useState<ApiItem[]>(initialApis);
  const [total, setTotal]   = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  // Initialise from URL so header search + direct links work
  const [search, setSearch]   = useState(urlSearch);
  const [category, setCategory] = useState('');
  const [sort, setSort]         = useState('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep in sync when the URL search param changes (e.g. header search)
  useEffect(() => {
    setSearch(urlSearch);
  }, [urlSearch]);

  const fetchApis = useCallback(async (q: string, cat: string, s: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q)   params.set('search', q);
      if (cat) params.set('category', cat);
      if (s)   params.set('sort', s);
      params.set('limit', '24');

      const res = await fetch(`/api/marketplace/apis?${params}`);
      const json = await res.json();
      if (json.success) {
        setApis(json.data.items);
        setTotal(json.data.total);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchApis(search, category, sort);
    }, search ? 350 : 0);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, category, sort, fetchApis]);

  // When the internal search box changes, also update the URL so the header stays in sync
  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      router.replace(val ? `/marketplace?search=${encodeURIComponent(val)}` : '/marketplace', { scroll: false } as never);
    }, 300);
  };

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Sort';
  const activeFiltersCount = (category ? 1 : 0) + (search ? 1 : 0);

  return (
    <section id="apis" className="px-6 pb-16 max-w-6xl mx-auto">
      {/* Controls */}
      <div className="mb-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-xl font-bold text-white">
              {category
                ? `${categories.find((c) => c.slug === category)?.name ?? ''} APIs`
                : 'All APIs'}
            </h2>
            <p className="text-sm text-[#666] mt-0.5">
              {loading ? 'Searching…' : `${total.toLocaleString()} API${total !== 1 ? 's' : ''} available`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
              <input
                type="search"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search APIs…"
                aria-label="Search APIs"
                className="w-48 sm:w-56 bg-[#121212] border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7]/50 transition-all"
              />
              {search && (
                <button onClick={() => handleSearchChange('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#666] hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort */}
            <div className="relative">
              <button
                onClick={() => setSortOpen(!sortOpen)}
                className="flex items-center gap-1.5 bg-[#121212] border border-white/10 hover:border-white/20 text-sm text-[#B0B0B0] hover:text-white px-3 py-2 rounded-lg transition-all"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {sortLabel}
                <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', sortOpen && 'rotate-180')} />
              </button>
              {sortOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setSortOpen(false)} />
                  <div className="absolute right-0 top-full mt-1.5 w-44 bg-[#1A1A1A] border border-white/10 rounded-xl shadow-xl z-20 py-1 overflow-hidden">
                    {SORT_OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        onClick={() => { setSort(o.value); setSortOpen(false); }}
                        className={cn(
                          'w-full text-left px-3 py-2 text-sm transition-colors',
                          sort === o.value
                            ? 'text-[#A78BFA] bg-[#6C5CE7]/10'
                            : 'text-[#B0B0B0] hover:text-white hover:bg-white/5'
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Clear filters */}
            {activeFiltersCount > 0 && (
              <button
                onClick={() => { handleSearchChange(''); setCategory(''); }}
                className="text-xs text-[#666] hover:text-[#B0B0B0] flex items-center gap-1 transition-colors"
              >
                <X className="w-3 h-3" /> Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Category chips */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setCategory('')}
            className={cn(
              'text-xs font-medium px-3 py-1.5 rounded-full border transition-all',
              !category
                ? 'bg-[#6C5CE7] border-[#6C5CE7] text-white'
                : 'bg-transparent border-white/10 text-[#B0B0B0] hover:border-white/20 hover:text-white'
            )}
          >
            All
          </button>
          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.name] ?? Zap;
            const colors = CATEGORY_COLORS[cat.name] ?? { text: 'text-[#B0B0B0]', bg: 'bg-white/5', border: 'border-white/10' };
            const active = category === cat.slug;
            return (
              <button
                key={cat.id}
                onClick={() => setCategory(active ? '' : cat.slug)}
                className={cn(
                  'flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border transition-all',
                  active
                    ? cn('text-white border-transparent', colors.bg, colors.border, 'shadow-sm')
                    : 'bg-transparent border-white/10 text-[#666] hover:border-white/20 hover:text-[#B0B0B0]'
                )}
              >
                <Icon className={cn('w-3 h-3', active ? colors.text : '')} />
                {cat.name}
                {cat._count.apis > 0 && (
                  <span className="text-[10px] text-[#666]">{cat._count.apis}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : apis.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {apis.map((api) => <ApiCardGrid key={api.id} api={api} />)}
        </div>
      ) : (
        <div className="text-center py-20 bg-[#121212] border border-white/8 rounded-xl">
          <Search className="w-10 h-10 text-[#333] mx-auto mb-3" strokeWidth={1.5} />
          <p className="text-white font-semibold mb-1">No APIs found</p>
          <p className="text-sm text-[#666] mb-4">
            {search ? `No results for "${search}"` : 'No APIs match your filters'}
          </p>
          <button
            onClick={() => { handleSearchChange(''); setCategory(''); }}
            className="text-sm text-[#6C5CE7] hover:text-[#A78BFA] transition-colors"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Load more hint */}
      {!loading && apis.length < total && (
        <p className="text-center text-xs text-[#444] mt-8">
          Showing {apis.length} of {total} APIs
        </p>
      )}
    </section>
  );
}
