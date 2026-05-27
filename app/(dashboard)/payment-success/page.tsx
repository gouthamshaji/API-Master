'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, ArrowRight, LayoutDashboard, Zap } from 'lucide-react';

function SuccessContent() {
  const searchParams = useSearchParams();
  const order = searchParams.get('order') ?? 'N/A';
  const apiName = searchParams.get('api') ?? 'API';

  return (
    <div className="max-w-md mx-auto text-center py-12">
      {/* Animated checkmark */}
      <div className="w-20 h-20 rounded-full bg-[#00B894]/15 border border-[#00B894]/30 flex items-center justify-center mx-auto mb-6 shadow-[0_0_40px_rgba(0,184,148,0.2)]">
        <CheckCircle2 className="w-10 h-10 text-[#00B894]" />
      </div>

      <h1 className="text-3xl font-bold text-white mb-2">Payment Successful!</h1>
      <p className="text-[#B0B0B0] mb-6">
        Your subscription to <span className="text-white font-semibold">{apiName}</span> is now active.
      </p>

      {/* Order info */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 mb-6 text-left space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-[#666]">Order number</span>
          <span className="text-white font-mono text-xs">{order}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#666]">Status</span>
          <span className="text-[#00B894] font-medium text-xs">Completed</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#666]">Subscription</span>
          <span className="text-[#00B894] font-medium text-xs">Active</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#666]">Quota expiry</span>
          <span className="text-white font-medium text-xs">Never</span>
        </div>
      </div>

      {/* Next steps */}
      <div className="space-y-3">
        <Link
          href="/api-keys"
          className="flex items-center justify-between bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-5 py-3 rounded-xl transition-all shadow-[0_0_20px_rgba(108,92,231,0.25)] group"
        >
          <div className="flex items-center gap-2.5">
            <Zap className="w-4 h-4" fill="white" />
            Generate API Key
          </div>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>

        <Link
          href="/dashboard"
          className="flex items-center justify-between bg-[#121212] hover:bg-[#1A1A1A] border border-white/10 text-[#B0B0B0] hover:text-white font-medium px-5 py-3 rounded-xl transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <LayoutDashboard className="w-4 h-4" />
            Go to Dashboard
          </div>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>

        <Link
          href="/marketplace"
          className="block text-sm text-[#666] hover:text-[#B0B0B0] transition-colors"
        >
          Browse more APIs →
        </Link>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-[40vh]"><span className="text-[#666]">Loading…</span></div>}>
      <SuccessContent />
    </Suspense>
  );
}
