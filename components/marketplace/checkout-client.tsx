'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CreditCard, Lock, CheckCircle2, Loader2, AlertCircle,
  ArrowLeft, Zap, ShieldCheck, Clock, Infinity,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface ApiInfo {
  id: string;
  name: string;
  description: string;
  pricingLabel: string;
  quotaPackSize: number;
  price: number;
  category: string | null;
}

type PaymentMethod = 'CREDIT_CARD' | 'PAYPAL' | 'CRYPTO';

interface CheckoutClientProps {
  api: ApiInfo;
  isTopup?: boolean;
  currentRemaining?: number | null;
}

export function CheckoutClient({ api, isTopup = false, currentRemaining = null }: CheckoutClientProps) {
  const router = useRouter();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CREDIT_CARD');
  const [card, setCard] = useState({ name: '', number: '', expiry: '', cvv: '' });

  const formatCardNumber = (v: string) =>
    v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
  const formatExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4);
    return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payMethod === 'CREDIT_CARD') {
      if (!card.name || !card.number || !card.expiry || !card.cvv) {
        setError('Please fill in all payment fields');
        return;
      }
    }
    setError('');
    setProcessing(true);

    try {
      // Step 1 — create subscription (or top up quota for existing subscription)
      const subRes = await fetch('/api/subscriptions/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiId: api.id }),
      });
      const subJson = await subRes.json();

      if (!subRes.ok) throw new Error(subJson.error ?? 'Failed to process subscription');

      const subscriptionId: string = subJson.data.subscriptionId;

      // Step 2 — confirm mock payment
      const payRes = await fetch('/api/payments/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId,
          paymentMethod: payMethod,
          ...(payMethod === 'CREDIT_CARD' && {
            cardDetails: {
              number: card.number.replace(/\s/g, ''),
              expiry: card.expiry,
              cvv: card.cvv,
              name: card.name,
            },
          }),
        }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok) throw new Error(payJson.error ?? 'Payment failed');

      toast.success(isTopup ? `Quota topped up — ${api.quotaPackSize.toLocaleString()} calls added! 🎉` : 'Payment successful! Subscription activated 🎉');
      router.push(
        `/payment/success?order=${encodeURIComponent(payJson.data.orderNumber)}&api=${encodeURIComponent(api.name)}&quota=${api.quotaPackSize}&topup=${isTopup ? '1' : '0'}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        href={`/marketplace`}
        className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#B0B0B0] transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Marketplace
      </Link>

      <h1 className="text-2xl font-bold text-white mb-1">
        {isTopup ? 'Top up your quota' : 'Complete your purchase'}
      </h1>
      <p className="text-sm text-[#666] mb-7">
        {isTopup ? (
          <>
            Add <span className="text-[#A78BFA]">{api.quotaPackSize.toLocaleString()} more calls</span> to your{' '}
            <span className="text-[#A78BFA]">{api.name}</span> subscription.
            {currentRemaining !== null && (
              <> You currently have <span className="text-[#FDCB6E]">{currentRemaining.toLocaleString()} calls</span> remaining.</>
            )}
          </>
        ) : (
          <>Subscribe to <span className="text-[#A78BFA]">{api.name}</span> and get instant API access.</>
        )}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* ── Payment form (3 cols) ── */}
        <div className="lg:col-span-3">
          <div className="bg-[#121212] border border-white/8 rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#6C5CE7]" />
                <span className="text-sm font-semibold text-white">Payment details</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#666]">
                <Lock className="w-3.5 h-3.5" />
                <span>Encrypted</span>
              </div>
            </div>

            {/* Test mode banner */}
            <div className="px-6 py-3 bg-[#FDCB6E]/8 border-b border-[#FDCB6E]/15">
              <div className="flex items-start gap-2 text-xs text-[#FDCB6E]">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Test mode:</strong> This is a mock payment. Use any card number (e.g. 4242 4242 4242 4242),
                  any future expiry, any CVV. Payment always succeeds.
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}

              {/* Payment method selector */}
              <div>
                <p className="text-sm font-medium text-[#B0B0B0] mb-2">Payment method</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['CREDIT_CARD', 'PAYPAL', 'CRYPTO'] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={cn(
                        'py-2 px-3 rounded-lg text-xs font-medium border transition-all',
                        payMethod === m
                          ? 'bg-[#6C5CE7]/15 border-[#6C5CE7]/40 text-[#A78BFA]'
                          : 'bg-transparent border-white/10 text-[#666] hover:border-white/20 hover:text-[#B0B0B0]'
                      )}
                    >
                      {m === 'CREDIT_CARD' ? '💳 Card' : m === 'PAYPAL' ? '🅿️ PayPal' : '₿ Crypto'}
                    </button>
                  ))}
                </div>
              </div>

              {payMethod === 'CREDIT_CARD' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Cardholder name</label>
                    <input
                      type="text"
                      value={card.name}
                      onChange={(e) => setCard({ ...card, name: e.target.value })}
                      placeholder="John Doe"
                      autoComplete="cc-name"
                      disabled={processing}
                      className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 focus:ring-1 focus:ring-[#6C5CE7]/20 transition-all disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Card number</label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={card.number}
                        onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })}
                        placeholder="4242 4242 4242 4242"
                        maxLength={19}
                        autoComplete="cc-number"
                        disabled={processing}
                        className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 pr-10 text-white text-sm font-mono placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 focus:ring-1 focus:ring-[#6C5CE7]/20 transition-all disabled:opacity-50"
                      />
                      <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#444]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Expiry</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={card.expiry}
                        onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })}
                        placeholder="MM/YY"
                        maxLength={5}
                        autoComplete="cc-exp"
                        disabled={processing}
                        className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm font-mono placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 focus:ring-1 focus:ring-[#6C5CE7]/20 transition-all disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">CVV</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        value={card.cvv}
                        onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                        placeholder="•••"
                        maxLength={4}
                        autoComplete="cc-csc"
                        disabled={processing}
                        className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm font-mono placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 focus:ring-1 focus:ring-[#6C5CE7]/20 transition-all disabled:opacity-50"
                      />
                    </div>
                  </div>
                </>
              )}

              {(payMethod === 'PAYPAL' || payMethod === 'CRYPTO') && (
                <div className="bg-[#1A1A1A] border border-white/8 rounded-lg p-6 text-center">
                  <p className="text-sm text-[#666]">
                    {payMethod === 'PAYPAL' ? '🅿️ PayPal mock mode — click Pay to proceed.' : '₿ Crypto mock mode — click Pay to proceed.'}
                  </p>
                  <p className="text-xs text-[#444] mt-1">Always succeeds in demo environment.</p>
                </div>
              )}

              <button
                type="submit"
                disabled={processing}
                className="w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-3.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(108,92,231,0.3)] disabled:opacity-60 disabled:cursor-not-allowed hover:shadow-[0_0_28px_rgba(108,92,231,0.45)]"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing…
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    {isTopup ? `Pay ${api.pricingLabel} — Add ${api.quotaPackSize.toLocaleString()} Calls` : `Pay ${api.pricingLabel} — Activate Now`}
                  </>
                )}
              </button>

              <p className="text-center text-xs text-[#555]">
                By completing this purchase you agree to our Terms of Service.
                This is a mock payment for demonstration purposes.
              </p>
            </form>
          </div>
        </div>

        {/* ── Order Summary (2 cols) ── */}
        <div className="lg:col-span-2 space-y-4">
          {/* API details */}
          <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/8 flex items-center gap-2">
              <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">Order Summary</span>
            </div>
            <div className="p-5 space-y-4">
              {/* API item */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#6C5CE7]/15 border border-[#6C5CE7]/20 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4 text-[#A78BFA]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{api.name}</p>
                  <p className="text-xs text-[#666]">{api.category ?? 'API'} · {isTopup ? 'Quota Top-up' : 'Quota Pack'}</p>
                </div>
              </div>

              {/* Line items */}
              <div className="space-y-2 pt-3 border-t border-white/8 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#666]">API calls</span>
                  <span className="text-white font-mono">{api.quotaPackSize.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#666]">Expires</span>
                  <span className="flex items-center gap-1 text-[#00B894] text-xs font-medium">
                    <Infinity className="w-3.5 h-3.5" /> Never
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#666]">Recurring</span>
                  <span className="text-[#00B894] text-xs font-medium">None</span>
                </div>
              </div>

              {/* Total */}
              <div className="flex justify-between items-center pt-3 border-t border-white/8">
                <span className="font-semibold text-white">Total</span>
                <span className="text-xl font-extrabold text-[#6C5CE7]">{api.pricingLabel}</span>
              </div>
            </div>
          </div>

          {/* Trust signals */}
          <div className="bg-[#121212] border border-white/8 rounded-xl p-4 space-y-2.5">
            {[
              { icon: CheckCircle2, text: 'Instant activation after payment'   },
              { icon: Clock,        text: 'Quota never expires'                 },
              { icon: Lock,         text: 'Mock payment — always succeeds'      },
              { icon: ShieldCheck,  text: 'Top-up quota at any time'            },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-xs text-[#666]">
                <Icon className="w-3.5 h-3.5 text-[#00B894] shrink-0" />
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
