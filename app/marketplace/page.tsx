import { Suspense } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layouts/header';
import { ApiGrid } from '@/components/marketplace/api-grid';
import { SkeletonCard } from '@/components/ui/skeleton';
import { ArrowRight, Zap, BarChart3, Globe, Shield } from 'lucide-react';
import prisma from '@/lib/prisma';

async function getInitialData() {
  try {
    const [apis, categories, total] = await Promise.all([
      prisma.api.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        include: {
          category: { select: { name: true, slug: true } },
          _count: { select: { subscriptions: { where: { status: 'ACTIVE', deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 24,
      }),
      prisma.apiCategory.findMany({
        include: { _count: { select: { apis: { where: { status: 'PUBLISHED', deletedAt: null } } } } },
        orderBy: { name: 'asc' },
      }),
      prisma.api.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    ]);
    return { apis, categories, total };
  } catch {
    return { apis: [], categories: [], total: 0 };
  }
}

export default async function MarketplacePage() {
  const { apis, categories, total } = await getInitialData();

  const initialApis = apis.map((api) => ({
    id: api.id,
    name: api.name,
    slug: api.slug,
    description: api.description,
    category: api.category ?? null,
    quotaPackSize: api.quotaPackSize,
    pricingLabel: api.pricingLabel,
    subscriberCount: api._count.subscriptions,
    isSubscribed: false, // no auth context server-side; client will update on refetch
  }));

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Header />

      {/* ── Hero ── */}
      <section className="relative pt-28 pb-20 px-6 overflow-hidden">
        {/* Layered background glows */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-[#6C5CE7]/6 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-20 left-1/4 w-[400px] h-[300px] bg-[#00B894]/4 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-20 right-1/4 w-[400px] h-[300px] bg-[#FD79A8]/4 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-[#6C5CE7]/10 border border-[#6C5CE7]/25 text-[#A78BFA] text-xs font-semibold px-4 py-2 rounded-full mb-7">
            <div className="w-1.5 h-1.5 rounded-full bg-[#00B894] shadow-[0_0_6px_#00B894]" />
            Sub-millisecond metering · Real-time quota tracking · Atomic transactions
          </div>

          {/* Headline */}
          <h1 className="text-5xl sm:text-6xl font-extrabold text-white leading-[1.1] tracking-tight mb-5">
            Publish APIs.{' '}
            <span className="relative">
              <span className="bg-gradient-to-r from-[#6C5CE7] via-[#A78BFA] to-[#6C5CE7] bg-clip-text text-transparent bg-size-200 animate-pulse">
                Track Usage.
              </span>
            </span>
            {' '}Get Paid.
          </h1>

          <p className="text-lg text-[#B0B0B0] max-w-2xl mx-auto leading-relaxed mb-9">
            The developer-first API marketplace with built-in usage metering.
            Publish your API, set a quota pack, and let APIMaster handle the billing,
            tracking, and real-time analytics — all with sub-millisecond latency.
          </p>

          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-7 py-3.5 rounded-xl transition-all shadow-[0_0_24px_rgba(108,92,231,0.35)] hover:shadow-[0_0_32px_rgba(108,92,231,0.5)] hover:-translate-y-0.5 active:translate-y-0"
            >
              Start for free <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#apis"
              className="inline-flex items-center gap-2 border border-white/15 hover:border-white/30 hover:bg-white/5 text-[#B0B0B0] hover:text-white font-semibold px-7 py-3.5 rounded-xl transition-all"
            >
              Browse APIs
            </a>
          </div>

          {/* Trust badges */}
          <div className="flex items-center justify-center gap-6 mt-8 flex-wrap">
            {[
              { icon: Shield, text: 'No credit card needed' },
              { icon: Zap,    text: 'Instant API access' },
              { icon: Globe,  text: 'Global infrastructure' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-1.5 text-xs text-[#666]">
                <Icon className="w-3.5 h-3.5 text-[#555]" />
                {text}
              </div>
            ))}
          </div>
        </div>

        {/* Stats bar */}
        <div className="relative mt-14 max-w-3xl mx-auto grid grid-cols-3 gap-4">
          {[
            { icon: BarChart3, label: 'API Calls / Day',   value: '1.2B+',  color: 'text-[#6C5CE7]',  glow: 'shadow-[0_0_20px_rgba(108,92,231,0.15)]' },
            { icon: Globe,     label: 'Global Uptime',     value: '99.99%', color: 'text-[#00B894]',   glow: 'shadow-[0_0_20px_rgba(0,184,148,0.15)]'  },
            { icon: Zap,       label: 'Avg Response Time', value: '<2ms',   color: 'text-[#FD79A8]',   glow: 'shadow-[0_0_20px_rgba(253,121,168,0.15)]' },
          ].map(({ icon: Icon, label, value, color, glow }) => (
            <div key={label} className={`bg-[#121212] border border-white/8 rounded-xl p-5 text-center ${glow}`}>
              <Icon className={`w-5 h-5 mx-auto mb-2 ${color}`} />
              <p className="text-2xl font-extrabold text-white tracking-tight">{value}</p>
              <p className="text-xs text-[#666] mt-0.5">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Interactive API Grid ── */}
      <Suspense fallback={
        <section className="px-6 pb-16 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        </section>
      }>
        <ApiGrid
          initialApis={initialApis}
          categories={categories}
          initialTotal={total}
        />
      </Suspense>
    </div>
  );
}
