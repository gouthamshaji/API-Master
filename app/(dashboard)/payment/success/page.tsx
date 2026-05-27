'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  CheckCircle2, Key, LayoutDashboard, Zap,
  ArrowRight, Copy, Terminal,
} from 'lucide-react';
import { toast } from 'sonner';

function SuccessContent() {
  const params = useSearchParams();
  const order = params.get('order') ?? 'AMK-DEMO';
  const apiName = params.get('api') ?? 'API';
  const quota = parseInt(params.get('quota') ?? '10000', 10);

  const steps = [
    { icon: Key,             label: 'Go to API Keys',   href: '/api-keys',    primary: true,  desc: 'Generate a new key to start calling this API' },
    { icon: LayoutDashboard, label: 'View Dashboard',   href: '/dashboard',   primary: false, desc: 'See your subscription, usage, and quota stats' },
    { icon: Terminal,        label: 'Try Playground',   href: '/playground',  primary: false, desc: 'Test the API directly in our built-in tester'  },
  ];

  return (
    <div className="max-w-lg mx-auto text-center py-10">
      {/* Success animation */}
      <div className="relative w-24 h-24 mx-auto mb-6">
        <div className="absolute inset-0 rounded-full bg-[#00B894]/15 animate-ping" style={{ animationDuration: '2s' }} />
        <div className="absolute inset-2 rounded-full bg-[#00B894]/20" />
        <div className="absolute inset-0 flex items-center justify-center">
          <CheckCircle2 className="w-14 h-14 text-[#00B894]" strokeWidth={1.5} />
        </div>
      </div>

      <h1 className="text-3xl font-extrabold text-white mb-2">Payment Successful!</h1>
      <p className="text-[#B0B0B0] mb-7">
        Your subscription to <span className="text-[#A78BFA] font-medium">{apiName}</span> is now active.
        You have <span className="text-white font-semibold">{quota.toLocaleString()}</span> API calls ready to use.
      </p>

      {/* Order card */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 mb-8 text-left">
        <p className="text-xs font-semibold text-[#666] uppercase tracking-wider mb-3">Order Confirmation</p>
        <div className="space-y-2.5">
          {[
            { label: 'Order #',    value: order,                    mono: true  },
            { label: 'API',        value: apiName,                  mono: false },
            { label: 'Quota',      value: `${quota.toLocaleString()} calls`, mono: false },
            { label: 'Status',     value: 'Active',                 mono: false, green: true },
          ].map(({ label, value, mono, green }) => (
            <div key={label} className="flex items-center justify-between text-sm">
              <span className="text-[#666]">{label}</span>
              <div className="flex items-center gap-1.5">
                <span className={`${mono ? 'font-mono text-[#E6E6E6]' : green ? 'text-[#00B894] font-semibold' : 'text-white'}`}>
                  {value}
                </span>
                {mono && (
                  <button
                    onClick={() => { navigator.clipboard.writeText(value); toast.success('Copied!'); }}
                    className="text-[#555] hover:text-[#A78BFA] transition-colors"
                    aria-label="Copy order number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* What's next */}
      <p className="text-sm font-semibold text-[#666] uppercase tracking-wider text-left mb-3">What&apos;s next?</p>
      <div className="space-y-3 mb-8">
        {steps.map(({ icon: Icon, label, href, primary, desc }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-4 p-4 rounded-xl border text-left transition-all group ${
              primary
                ? 'bg-[#6C5CE7]/10 border-[#6C5CE7]/25 hover:bg-[#6C5CE7]/20 hover:border-[#6C5CE7]/40'
                : 'bg-[#121212] border-white/8 hover:border-white/15 hover:bg-[#1A1A1A]'
            }`}
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${primary ? 'bg-[#6C5CE7]/20' : 'bg-white/5'}`}>
              <Icon className={`w-5 h-5 ${primary ? 'text-[#A78BFA]' : 'text-[#666]'} group-hover:scale-110 transition-transform`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${primary ? 'text-[#A78BFA]' : 'text-white'}`}>{label}</p>
              <p className="text-xs text-[#666] truncate">{desc}</p>
            </div>
            <ArrowRight className={`w-4 h-4 shrink-0 ${primary ? 'text-[#A78BFA]' : 'text-[#555]'} group-hover:translate-x-0.5 transition-transform`} />
          </Link>
        ))}
      </div>

      <Link
        href="/marketplace"
        className="text-sm text-[#555] hover:text-[#B0B0B0] transition-colors inline-flex items-center gap-1"
      >
        <Zap className="w-3.5 h-3.5" /> Browse more APIs
      </Link>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 rounded-full border-2 border-[#6C5CE7]/30 border-t-[#6C5CE7] animate-spin" />
      </div>
    }>
      <SuccessContent />
    </Suspense>
  );
}
