import { notFound } from 'next/navigation';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import {
  ArrowLeft, CheckCircle2, Zap, Users, Clock, Lock,
  Copy, Terminal, BookOpen, ChevronRight,
} from 'lucide-react';
import { Header } from '@/components/layouts/header';
import { CodeBlock } from '@/components/ui/code-block';
import { StatusBadge } from '@/components/ui/status-dot';
import { Badge } from '@/components/ui/badge';
import { QuotaProgress } from '@/components/ui/quota-progress';
import prisma from '@/lib/prisma';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'apimaster-secret-change-in-production'
);

const METHOD_COLORS: Record<string, string> = {
  GET:    'bg-[#00B894]/12 text-[#00B894] border border-[#00B894]/25',
  POST:   'bg-[#0984E3]/12 text-[#74B9FF] border border-[#0984E3]/25',
  PUT:    'bg-[#6C5CE7]/12 text-[#A78BFA] border border-[#6C5CE7]/25',
  DELETE: 'bg-[#D63031]/12 text-[#FF7675] border border-[#D63031]/25',
  PATCH:  'bg-[#FD79A8]/12 text-[#FD79A8] border border-[#FD79A8]/25',
};

const CATEGORY_COLORS: Record<string, string> = {
  'Data':          'text-[#74B9FF] bg-[#74B9FF]/10 border-[#74B9FF]/20',
  'AI':            'text-[#A78BFA] bg-[#A78BFA]/10 border-[#A78BFA]/20',
  'Finance':       'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/20',
  'Communication': 'text-[#FD79A8] bg-[#FD79A8]/10 border-[#FD79A8]/20',
  'Location':      'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20',
  'Weather':       'text-[#74B9FF] bg-[#74B9FF]/10 border-[#74B9FF]/20',
  'Analytics':     'text-[#0984E3] bg-[#0984E3]/10 border-[#0984E3]/20',
};

async function getApi(slug: string) {
  return prisma.api.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      category: true,
      _count: { select: { subscriptions: { where: { status: 'ACTIVE', deletedAt: null } } } },
    },
  });
}

async function getAuthInfo(apiId: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token) return { isAuth: false, isSubscribed: false, subscriptionId: null };
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId as string;
    const sub = await prisma.subscription.findFirst({
      where: { userId, apiId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, remainingQuota: true, totalQuota: true },
    });
    return { isAuth: true, isSubscribed: !!sub, subscriptionId: sub?.id ?? null, remaining: sub?.remainingQuota, total: sub?.totalQuota };
  } catch {
    return { isAuth: false, isSubscribed: false, subscriptionId: null };
  }
}

// Build endpoint examples from the main endpoint
function buildEndpoints(endpoint: string, apiName: string) {
  const base = endpoint.replace(/\/$/, '');
  return [
    { method: 'GET',  path: base,              description: `Fetch ${apiName} data`          },
    { method: 'GET',  path: `${base}/current`, description: 'Get current data'               },
    { method: 'POST', path: `${base}/query`,   description: 'Query with custom parameters'   },
  ];
}

export default async function ApiDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const api = await getApi(slug);
  if (!api) notFound();

  const auth = await getAuthInfo(api.id);
  const mockResponseStr = JSON.stringify(api.mockResponse, null, 2);
  const endpoints = buildEndpoints(api.endpoint, api.name);
  const catColors = api.category ? (CATEGORY_COLORS[api.category.name] ?? 'text-[#B0B0B0] bg-white/5 border-white/10') : '';
  const curlExample = `curl -X GET "${api.endpoint}" \\
  -H "Authorization: Bearer amk_your_api_key_here" \\
  -H "Content-Type: application/json"`;

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Header />

      <div className="max-w-6xl mx-auto px-6 pt-24 pb-16">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm text-[#666] mb-6">
          <Link href="/marketplace" className="hover:text-[#B0B0B0] transition-colors">Marketplace</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          {api.category && (
            <>
              <span>{api.category.name}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </>
          )}
          <span className="text-white">{api.name}</span>
        </nav>

        {/* ── API Header ── */}
        <div className="bg-[#121212] border border-white/8 rounded-2xl p-6 mb-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center border ${catColors || 'bg-[#6C5CE7]/10 border-[#6C5CE7]/20'}`}>
                <Zap className="w-7 h-7 text-[#A78BFA]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-bold text-white">{api.name}</h1>
                  <Badge variant="outline" className="font-mono text-xs">v{api.version}</Badge>
                  {api.category && (
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${catColors}`}>
                      {api.category.name}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <StatusBadge status="online" label="Live" />
                  <span className="flex items-center gap-1 text-xs text-[#666]">
                    <Users className="w-3.5 h-3.5" />
                    {api._count.subscriptions.toLocaleString()} subscribers
                  </span>
                  <span className="flex items-center gap-1 text-xs text-[#666]">
                    <Clock className="w-3.5 h-3.5" />
                    No expiry
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[#B0B0B0] mt-4 leading-relaxed text-[15px]">{api.description}</p>

          {/* Subscribed quota bar */}
          {auth.isSubscribed && auth.remaining !== undefined && auth.total !== undefined && (
            <div className="mt-5 pt-5 border-t border-white/8">
              <div className="flex items-center justify-between text-xs text-[#666] mb-2">
                <span>Your quota</span>
                <span className="font-mono">{auth.remaining?.toLocaleString()} / {auth.total?.toLocaleString()} calls remaining</span>
              </div>
              <QuotaProgress used={auth.total - auth.remaining} total={auth.total} size="lg" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* ── Left: Details (3 cols) ── */}
          <div className="lg:col-span-3 space-y-6">

            {/* Endpoints */}
            <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/8 bg-[#111]">
                <Terminal className="w-4 h-4 text-[#666]" />
                <h2 className="text-sm font-semibold text-white">Endpoints</h2>
              </div>
              <div className="divide-y divide-white/5">
                {endpoints.map((ep, i) => (
                  <div key={i} className="flex items-center gap-3 px-5 py-3 hover:bg-[#1A1A1A] transition-colors">
                    <span className={`text-[11px] font-bold font-mono px-2 py-0.5 rounded whitespace-nowrap ${METHOD_COLORS[ep.method] ?? METHOD_COLORS.GET}`}>
                      {ep.method}
                    </span>
                    <code className="text-sm font-mono text-[#E6E6E6] flex-1 truncate">{ep.path}</code>
                    <span className="text-xs text-[#666] hidden sm:block whitespace-nowrap">{ep.description}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sample Response */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-sm font-semibold text-white">Sample Response</h2>
                <Badge variant="outline" className="text-[10px] font-mono text-[#00B894]">200 OK</Badge>
              </div>
              <CodeBlock
                code={mockResponseStr}
                language="json"
                title="response.json"
                maxHeight="300px"
              />
            </div>

            {/* Quick Start */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-[#6C5CE7]" />
                <h2 className="text-sm font-semibold text-white">Quick Start</h2>
              </div>
              <CodeBlock
                code={curlExample}
                language="bash"
                title="terminal"
                maxHeight="160px"
              />
              <p className="text-xs text-[#666] mt-2">
                Replace <code className="font-mono text-[#A78BFA]">amk_your_api_key_here</code> with your key from{' '}
                <Link href="/api-keys" className="text-[#6C5CE7] hover:text-[#A78BFA]">API Keys</Link>.
              </p>
            </div>
          </div>

          {/* ── Right: Pricing & Subscribe (2 cols) ── */}
          <div className="lg:col-span-2">
            <div className="lg:sticky lg:top-8 space-y-4">
              {/* Pricing card */}
              <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/8">
                  <p className="text-xs font-semibold text-[#666] uppercase tracking-wider mb-1">One-Time Price</p>
                  <p className="text-4xl font-extrabold text-[#6C5CE7] tracking-tight">{api.pricingLabel}</p>
                  <p className="text-xs text-[#666] mt-0.5">No subscription. No renewal.</p>
                </div>
                <div className="px-5 py-4 space-y-2.5">
                  {[
                    { icon: CheckCircle2, text: `${api.quotaPackSize.toLocaleString()} API calls`, highlight: true },
                    { icon: CheckCircle2, text: 'Quota valid indefinitely',      highlight: false },
                    { icon: CheckCircle2, text: 'No recurring charges',          highlight: false },
                    { icon: CheckCircle2, text: 'Top-up anytime',                highlight: false },
                    { icon: Lock,         text: 'Secure API key authentication', highlight: false },
                  ].map(({ icon: Icon, text, highlight }) => (
                    <div key={text} className="flex items-center gap-2.5 text-sm">
                      <Icon className={`w-4 h-4 shrink-0 ${highlight ? 'text-[#6C5CE7]' : 'text-[#00B894]'}`} />
                      <span className={highlight ? 'text-white font-medium' : 'text-[#B0B0B0]'}>{text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA */}
              {auth.isSubscribed ? (
                <div className="space-y-3">
                  <div className="bg-[#00B894]/10 border border-[#00B894]/25 rounded-xl p-4 text-center">
                    <CheckCircle2 className="w-7 h-7 text-[#00B894] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[#00B894]">You&apos;re subscribed</p>
                    <p className="text-xs text-[#666] mt-0.5">{auth.remaining?.toLocaleString()} calls remaining</p>
                  </div>
                  <Link
                    href="/playground"
                    className="flex items-center justify-center gap-2 w-full bg-[#6C5CE7]/10 hover:bg-[#6C5CE7]/20 border border-[#6C5CE7]/20 text-[#A78BFA] font-semibold py-2.5 rounded-xl text-sm transition-all"
                  >
                    <Terminal className="w-4 h-4" /> Test in Playground
                  </Link>
                  <Link
                    href={`/checkout/${api.id}`}
                    className="flex items-center justify-center gap-2 w-full bg-transparent border border-white/10 hover:border-[#6C5CE7]/40 text-[#666] hover:text-[#A78BFA] font-medium py-2.5 rounded-xl text-sm transition-all"
                  >
                    <Zap className="w-3.5 h-3.5" /> Top up quota
                  </Link>
                </div>
              ) : auth.isAuth ? (
                <Link
                  href={`/checkout/${api.id}`}
                  className="flex items-center justify-center gap-2 w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-3.5 rounded-xl text-sm transition-all shadow-[0_0_20px_rgba(108,92,231,0.3)] hover:shadow-[0_0_28px_rgba(108,92,231,0.45)] hover:-translate-y-0.5"
                >
                  Subscribe for {api.pricingLabel} <ArrowLeft className="w-4 h-4 rotate-180" />
                </Link>
              ) : (
                <div className="space-y-2">
                  <Link
                    href={`/login?from=/marketplace/${api.slug}`}
                    className="flex items-center justify-center gap-2 w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-3.5 rounded-xl text-sm transition-all shadow-[0_0_20px_rgba(108,92,231,0.3)]"
                  >
                    Login to subscribe
                  </Link>
                  <Link
                    href="/register"
                    className="flex items-center justify-center w-full bg-transparent border border-white/12 hover:border-white/20 text-[#B0B0B0] hover:text-white font-medium py-2.5 rounded-xl text-sm transition-all"
                  >
                    Create free account
                  </Link>
                </div>
              )}

              {/* Playground CTA for guests */}
              {!auth.isSubscribed && (
                <Link
                  href="/playground"
                  className="flex items-center justify-center gap-2 w-full bg-transparent border border-white/8 hover:border-white/15 text-[#666] hover:text-[#B0B0B0] font-medium py-2.5 rounded-xl text-sm transition-all"
                >
                  <Terminal className="w-4 h-4" /> Test in Playground (free)
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
