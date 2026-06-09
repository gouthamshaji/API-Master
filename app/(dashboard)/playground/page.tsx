'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Terminal, Send, Copy, CheckCircle2, AlertCircle, Loader2,
  Zap, Clock, BarChart3, Key, ChevronDown, RefreshCw,
  Play, ShoppingBag, AlertTriangle, Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { QuotaProgress } from '@/components/ui/quota-progress';
import { toast } from 'sonner';

// ── Types ───────────────────────────────────────────────────────────────────

interface Subscription {
  id:             string;
  status:         string;
  remainingQuota: number;
  totalQuota:     number;
  api: { id: string; name: string; slug: string; endpoint: string };
}

interface ApiKeyOption {
  id:             string;
  name:           string;
  keyPrefix:      string;
  keyLastFour:    string;
  subscriptionId: string;
}

interface InvokeResult {
  success:    boolean;
  statusCode: number;
  data?:      unknown;
  error?:     string;
  meta: {
    quotaConsumed:  number;
    remainingQuota: number;
    responseTimeMs: number;
  };
}

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// ── JSON Syntax Highlighter ─────────────────────────────────────────────────

function colorizeJson(json: string): string {
  return json
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/("(?:[^"\\]|\\.)*")\s*:/g, '<span style="color:#A78BFA">$1</span>:')
    .replace(/:\s*("(?:[^"\\]|\\.)*")/g, ': <span style="color:#74B9FF">$1</span>')
    .replace(/:\s*(true|false)/g, ': <span style="color:#FD79A8">$1</span>')
    .replace(/:\s*(null)/g,       ': <span style="color:#FDCB6E">$1</span>')
    .replace(/:\s*(-?\d+\.?\d*)/g, ': <span style="color:#00B894">$1</span>');
}

function JsonViewer({ data, maxHeight = '400px' }: { data: unknown; maxHeight?: string }) {
  const [copied, setCopied] = useState(false);
  const jsonStr = JSON.stringify(data, null, 2);

  return (
    <div className="relative bg-[#0D0D0D] rounded-xl border border-white/8 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/8 bg-[#111]">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-[#FF5F56]" />
          <div className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
          <div className="w-3 h-3 rounded-full bg-[#27C93F]" />
        </div>
        <span className="text-[10px] text-[#555] font-mono">response.json</span>
        <button
          onClick={() => { navigator.clipboard.writeText(jsonStr); setCopied(true); toast.success('Copied'); setTimeout(() => setCopied(false), 2000); }}
          className="text-[#555] hover:text-[#B0B0B0] transition-colors"
        >
          {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-[#00B894]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      <div
        className="overflow-auto p-4 font-mono text-xs leading-relaxed"
        style={{ maxHeight }}
        dangerouslySetInnerHTML={{ __html: colorizeJson(jsonStr) }}
      />
    </div>
  );
}

function StatusBadge({ code }: { code: number }) {
  const ok = code >= 200 && code < 300;
  const warn = code >= 400 && code < 500;
  return (
    <span className={cn(
      'text-xs font-bold font-mono px-2.5 py-1 rounded-full border',
      ok   ? 'text-[#00B894] bg-[#00B894]/10 border-[#00B894]/25' :
      warn ? 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/25' :
             'text-[#FF7675] bg-[#D63031]/10 border-[#D63031]/25'
    )}>
      {code}
    </span>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function PlaygroundPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [apiKeys,       setApiKeys]       = useState<ApiKeyOption[]>([]);
  const [loading,       setLoading]       = useState(true);

  // Request state
  const [selectedSub,  setSelectedSub]  = useState('');
  const [method,       setMethod]       = useState('GET');
  const [pathSuffix,   setPathSuffix]   = useState('');
  const [bodyText,     setBodyText]     = useState('{\n  \n}');
  const [bodyError,    setBodyError]    = useState('');

  // Key mode: 'saved' uses a keyId, 'manual' uses pasted raw key
  const [keyMode,      setKeyMode]      = useState<'saved' | 'manual'>('saved');
  const [selectedKeyId, setSelectedKeyId] = useState('');   // for 'saved' mode
  const [rawKeyInput,  setRawKeyInput]  = useState('');     // for 'manual' mode

  // Response state
  const [result,    setResult]    = useState<InvokeResult | null>(null);
  const [sending,   setSending]   = useState(false);
  const [sendCount, setSendCount] = useState(0);

  // Quota display
  const [remaining, setRemaining] = useState<number | null>(null);
  const [total,     setTotal]     = useState<number | null>(null);

  const rawKeyRef = useRef<HTMLInputElement>(null);

  const currentSub = subscriptions.find((s) => s.id === selectedSub);
  const subKeys    = apiKeys.filter((k) => k.subscriptionId === selectedSub);
  const selectedKey = apiKeys.find((k) => k.id === selectedKeyId);

  // Display string for the cURL snippet — never exposes the real key
  const displayKey = keyMode === 'saved' && selectedKey
    ? `${selectedKey.keyPrefix}••••${selectedKey.keyLastFour}`
    : rawKeyInput
      ? rawKeyInput.slice(0, 10) + '••••' + rawKeyInput.slice(-4)
      : 'YOUR_API_KEY';

  const fetchData = useCallback(async () => {
    const [subsRes, keysRes] = await Promise.all([
      fetch('/api/subscriptions'),
      fetch('/api/api-keys'),
    ]);
    const [subsJson, keysJson] = await Promise.all([subsRes.json(), keysRes.json()]);
    const subs: Subscription[] = subsJson.success
      ? subsJson.data.filter((s: Subscription) => s.status === 'ACTIVE') : [];
    const keys: ApiKeyOption[] = keysJson.success
      ? keysJson.data.filter((k: ApiKeyOption & { isActive: boolean }) => k.isActive) : [];

    setSubscriptions(subs);
    setApiKeys(keys);

    if (subs.length > 0) {
      setSelectedSub(subs[0].id);
      setRemaining(subs[0].remainingQuota);
      setTotal(subs[0].totalQuota);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // When subscription changes → update quota display, reset key selection
  useEffect(() => {
    const sub = subscriptions.find((s) => s.id === selectedSub);
    if (sub) { setRemaining(sub.remainingQuota); setTotal(sub.totalQuota); }
    setSelectedKeyId('');
    setRawKeyInput('');
    setKeyMode('saved');
  }, [selectedSub, subscriptions]);

  // Auto-select first key when sub changes and keys are available
  useEffect(() => {
    if (subKeys.length > 0 && !selectedKeyId) {
      setSelectedKeyId(subKeys[0].id);
    }
  }, [subKeys, selectedKeyId]);

  const validateBody = (text: string) => {
    if (!['POST', 'PUT', 'PATCH'].includes(method)) return true;
    if (!text.trim()) return true;
    try { JSON.parse(text); setBodyError(''); return true; }
    catch (e) { setBodyError(e instanceof Error ? e.message : 'Invalid JSON'); return false; }
  };

  const canSend = keyMode === 'saved' ? !!selectedKeyId : !!rawKeyInput.trim();

  const handleSend = async () => {
    if (!canSend) {
      if (keyMode === 'manual') {
        toast.error('Paste your API key first');
        rawKeyRef.current?.focus();
      } else {
        toast.error('Select an API key first');
      }
      return;
    }
    if (!validateBody(bodyText)) return;

    setSending(true);
    setSendCount((c) => c + 1);

    let parsedBody: Record<string, unknown> | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && bodyText.trim()) {
      try { parsedBody = JSON.parse(bodyText); } catch { /* ignore */ }
    }

    const invokeStart = Date.now();
    try {
      const payload: Record<string, unknown> = {
        method,
        endpoint: pathSuffix || '/',
        ...(parsedBody && { params: parsedBody }),
      };

      // Use keyId (session-authenticated) or rawKey depending on mode
      if (keyMode === 'saved') {
        payload.keyId = selectedKeyId;
      } else {
        payload.rawKey = rawKeyInput.trim();
      }

      const res = await fetch('/api/dashboard/playground-invoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      const clientTime = Date.now() - invokeStart;

      setResult({
        success:    json.success,
        statusCode: res.status,
        data:       json.success ? json.data : undefined,
        error:      json.success ? undefined : json.error,
        meta: {
          quotaConsumed:  json.meta?.quotaConsumed ?? 0,
          remainingQuota: json.meta?.remainingQuota ?? (remaining ?? 0),
          responseTimeMs: json.meta?.responseTimeMs ?? clientTime,
        },
      });

      if (json.success && json.meta?.remainingQuota !== undefined) {
        setRemaining(json.meta.remainingQuota);
        // Also refresh subscription list so the displayed total stays in sync
        // (fire-and-forget — don't await so the response panel shows immediately)
        fetch('/api/subscriptions').then((r) => r.json()).then((j) => {
          if (j.success) {
            const updated: Subscription[] = j.data.filter((s: Subscription) => s.status === 'ACTIVE');
            setSubscriptions(updated);
            // Re-sync remaining from server in case of concurrent calls
            const activeSub = updated.find((s) => s.id === selectedSub);
            if (activeSub) {
              setRemaining(activeSub.remainingQuota);
              setTotal(activeSub.totalQuota);
            }
          }
        }).catch(() => { /* non-fatal */ });
      }

      if (json.success) {
        toast.success('Request successful — 1 quota used');
      }
    } catch (e) {
      setResult({
        success: false, statusCode: 0,
        error: e instanceof Error ? e.message : 'Network error',
        meta: { quotaConsumed: 0, remainingQuota: remaining ?? 0, responseTimeMs: Date.now() - invokeStart },
      });
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="API Playground" description="Test your subscribed APIs live" />
        <div className="flex items-center justify-center h-60">
          <Loader2 className="w-8 h-8 text-[#6C5CE7] animate-spin" />
        </div>
      </div>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <div>
        <PageHeader title="API Playground" description="Test your subscribed APIs live" />
        <div className="bg-[#121212] border border-white/8 rounded-2xl p-14 flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center">
            <ShoppingBag className="w-8 h-8 text-[#6C5CE7]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-white font-bold text-lg mb-1">No subscriptions yet</p>
            <p className="text-sm text-[#666]">Subscribe to an API and generate a key to start testing here.</p>
          </div>
          <a href="/marketplace" className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all">
            Browse APIs
          </a>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader title="API Playground" description="Test your APIs live with real quota metering" />
        <button onClick={fetchData} className="p-2 rounded-lg border border-white/8 hover:border-white/15 text-[#666] hover:text-white transition-all" aria-label="Refresh">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* ── Left: Request Builder ───────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Subscription selector */}
          <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/8">
              <Zap className="w-3.5 h-3.5 text-[#6C5CE7]" />
              <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">API</span>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <select
                  value={selectedSub}
                  onChange={(e) => setSelectedSub(e.target.value)}
                  className="w-full appearance-none bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/60 transition-all pr-8"
                >
                  {subscriptions.map((s) => (
                    <option key={s.id} value={s.id}>{s.api.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555] pointer-events-none" />
              </div>

              {currentSub && (
                <div className="bg-[#1A1A1A] border border-white/8 rounded-lg px-3 py-2">
                  <p className="text-[10px] text-[#555] uppercase tracking-wider mb-1">Base endpoint</p>
                  <code className="text-xs font-mono text-[#B0B0B0] break-all">{currentSub.api.endpoint}</code>
                </div>
              )}
            </div>
          </div>

          {/* Method + path */}
          <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/8">
              <Terminal className="w-3.5 h-3.5 text-[#6C5CE7]" />
              <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">Request</span>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#666] mb-1.5">Method</label>
                <div className="flex gap-1.5 flex-wrap">
                  {HTTP_METHODS.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      className={cn(
                        'text-xs font-bold font-mono px-2.5 py-1 rounded border transition-all',
                        method === m
                          ? m === 'GET'    ? 'bg-[#00B894]/15 border-[#00B894]/40 text-[#00B894]'
                          : m === 'POST'   ? 'bg-[#0984E3]/15 border-[#0984E3]/40 text-[#74B9FF]'
                          : m === 'PUT'    ? 'bg-[#6C5CE7]/15 border-[#6C5CE7]/40 text-[#A78BFA]'
                          : m === 'DELETE' ? 'bg-[#D63031]/15 border-[#D63031]/40 text-[#FF7675]'
                          :                  'bg-[#FD79A8]/15 border-[#FD79A8]/40 text-[#FD79A8]'
                          : 'bg-transparent border-white/10 text-[#555] hover:border-white/20 hover:text-[#B0B0B0]'
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#666] mb-1.5">
                  Path suffix <span className="text-[#444]">(optional)</span>
                </label>
                <input
                  type="text"
                  value={pathSuffix}
                  onChange={(e) => setPathSuffix(e.target.value)}
                  placeholder="/current or /query"
                  className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-[#B0B0B0] placeholder:text-[#444] focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
                />
              </div>

              {['POST', 'PUT', 'PATCH'].includes(method) && (
                <div>
                  <label className="block text-xs font-medium text-[#666] mb-1.5">Request body (JSON)</label>
                  <div className="relative">
                    <textarea
                      value={bodyText}
                      onChange={(e) => { setBodyText(e.target.value); validateBody(e.target.value); }}
                      spellCheck={false}
                      rows={6}
                      className={cn(
                        'w-full bg-[#0D0D0D] border rounded-lg px-3 py-2.5 text-xs font-mono text-[#B0B0B0] placeholder:text-[#444] focus:outline-none resize-none transition-all leading-relaxed',
                        bodyError ? 'border-red-500/40 focus:border-red-500/60' : 'border-white/8 focus:border-[#6C5CE7]/60'
                      )}
                    />
                    {bodyError && (
                      <p className="text-[10px] text-red-400 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {bodyError}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* API Key panel — fixed UX */}
          <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
              <div className="flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-[#6C5CE7]" />
                <span className="text-xs font-semibold text-[#666] uppercase tracking-wider">API Key</span>
              </div>
              {/* Toggle between saved / manual */}
              <div className="flex gap-1 text-[10px]">
                <button
                  onClick={() => setKeyMode('saved')}
                  className={cn(
                    'px-2 py-0.5 rounded-md border transition-all',
                    keyMode === 'saved'
                      ? 'bg-[#6C5CE7]/15 border-[#6C5CE7]/40 text-[#A78BFA]'
                      : 'border-white/10 text-[#555] hover:text-[#999]'
                  )}
                >
                  Saved key
                </button>
                <button
                  onClick={() => setKeyMode('manual')}
                  className={cn(
                    'px-2 py-0.5 rounded-md border transition-all',
                    keyMode === 'manual'
                      ? 'bg-[#6C5CE7]/15 border-[#6C5CE7]/40 text-[#A78BFA]'
                      : 'border-white/10 text-[#555] hover:text-[#999]'
                  )}
                >
                  Paste key
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {keyMode === 'saved' ? (
                <>
                  {subKeys.length > 0 ? (
                    <>
                      <div className="relative">
                        <select
                          value={selectedKeyId}
                          onChange={(e) => setSelectedKeyId(e.target.value)}
                          className="w-full appearance-none bg-[#1A1A1A] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-[#B0B0B0] focus:outline-none focus:border-[#6C5CE7]/60 transition-all pr-7"
                        >
                          <option value="">— Select a key —</option>
                          {subKeys.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.name} · {k.keyPrefix}…{k.keyLastFour}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#555] pointer-events-none" />
                      </div>
                      {selectedKey && (
                        <div className="flex items-center gap-2 bg-[#6C5CE7]/8 border border-[#6C5CE7]/20 rounded-lg px-3 py-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#6C5CE7] shrink-0" />
                          <div>
                            <p className="text-[11px] text-[#A78BFA] font-semibold">{selectedKey.name}</p>
                            <p className="text-[10px] text-[#666] font-mono">{selectedKey.keyPrefix}••••{selectedKey.keyLastFour}</p>
                          </div>
                        </div>
                      )}
                      <p className="text-[10px] text-[#555] flex items-center gap-1.5">
                        <Info className="w-3 h-3 shrink-0" />
                        Your key is used securely server-side — the raw value is never re-exposed.
                      </p>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[10px] text-[#555] flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        No active keys for this subscription.
                      </p>
                      <a href="/api-keys" className="inline-flex items-center gap-1 text-[10px] text-[#6C5CE7] hover:text-[#A78BFA]">
                        Generate one on the API Keys page →
                      </a>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <input
                    ref={rawKeyRef}
                    type="password"
                    value={rawKeyInput}
                    onChange={(e) => setRawKeyInput(e.target.value)}
                    placeholder="amk_••••••••••••••••••••••••••"
                    className="w-full bg-[#0D0D0D] border border-white/8 rounded-lg px-3 py-2 text-xs font-mono text-[#B0B0B0] placeholder:text-[#444] focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
                  />
                  <p className="text-[10px] text-[#555] flex items-center gap-1.5">
                    <Info className="w-3 h-3 shrink-0" />
                    Paste the full key you copied at generation time (amk_ + 64 hex chars).
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={sending || !canSend}
            className="w-full flex items-center justify-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-bold py-3.5 rounded-xl text-sm transition-all shadow-[0_0_20px_rgba(108,92,231,0.3)] disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-[0_0_28px_rgba(108,92,231,0.45)]"
          >
            {sending ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
            ) : (
              <><Play className="w-4 h-4 fill-white" /> Send Request</>
            )}
          </button>
        </div>

        {/* ── Right: Response + Quota ─────────────────────────────────────── */}
        <div className="lg:col-span-3 space-y-4">

          {/* Quota meter */}
          <div className="bg-[#121212] border border-white/8 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#6C5CE7]" />
                <span className="text-sm font-semibold text-white">Live Quota</span>
                {result && (
                  <span className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-full border font-semibold',
                    result.meta.quotaConsumed > 0
                      ? 'text-[#FDCB6E] bg-[#FDCB6E]/10 border-[#FDCB6E]/20'
                      : 'text-[#555] bg-white/5 border-white/10'
                  )}>
                    -{result.meta.quotaConsumed} from last call
                  </span>
                )}
              </div>
              <span className="font-mono text-xs text-[#666]">
                {remaining !== null ? remaining.toLocaleString() : '—'} / {total !== null ? total.toLocaleString() : '—'}
              </span>
            </div>
            {remaining !== null && total !== null && (
              <QuotaProgress used={total - remaining} total={total} size="lg" />
            )}
            <p className="text-[10px] text-[#555] mt-2">
              Quota valid indefinitely · Updates in real-time after each call
            </p>
          </div>

          {/* Response panel */}
          <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
              <div className="flex items-center gap-3">
                <Terminal className="w-4 h-4 text-[#6C5CE7]" />
                <span className="text-sm font-semibold text-white">Response</span>
                {result && (
                  <>
                    <StatusBadge code={result.statusCode} />
                    <span className="flex items-center gap-1 text-xs text-[#666]">
                      <Clock className="w-3 h-3" />{result.meta.responseTimeMs}ms
                    </span>
                  </>
                )}
              </div>
              {sendCount > 0 && (
                <span className="text-[10px] text-[#555]">{sendCount} request{sendCount !== 1 ? 's' : ''} sent</span>
              )}
            </div>

            <div className="p-4">
              {!result ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-14 h-14 rounded-full bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center mb-4">
                    <Send className="w-6 h-6 text-[#6C5CE7]" strokeWidth={1.5} />
                  </div>
                  <p className="text-sm font-semibold text-white mb-1">No response yet</p>
                  <p className="text-xs text-[#555]">Configure a request and hit Send</p>
                </div>
              ) : result.success ? (
                <JsonViewer data={result.data} />
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-3 bg-red-500/8 border border-red-500/20 rounded-xl p-4">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-red-300 mb-1">
                        {result.statusCode === 401 ? 'Unauthorized — Invalid API key'
                         : result.statusCode === 429 ? 'Quota Exceeded'
                         : `Error ${result.statusCode}`}
                      </p>
                      <p className="text-xs text-red-400/80">{result.error}</p>
                    </div>
                  </div>
                  {result.statusCode === 429 && (
                    <a href="/marketplace" className="flex items-center gap-2 text-sm text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
                      <Zap className="w-4 h-4" /> Top up quota in Marketplace →
                    </a>
                  )}
                </div>
              )}
            </div>

            {result && result.success && (
              <div className="flex items-center gap-4 px-4 py-2.5 border-t border-white/8 bg-[#111]">
                <div className="flex items-center gap-1.5 text-xs">
                  <CheckCircle2 className="w-3 h-3 text-[#00B894]" />
                  <span className="text-[#00B894] font-semibold">{result.statusCode}</span>
                  <span className="text-[#555]">OK</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#666]">
                  <Clock className="w-3 h-3" /> {result.meta.responseTimeMs}ms
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#666]">
                  <Zap className="w-3 h-3" /> {result.meta.quotaConsumed} call consumed
                </div>
                <div className="ml-auto text-xs text-[#666] font-mono">
                  {result.meta.remainingQuota.toLocaleString()} remaining
                </div>
              </div>
            )}
          </div>

          {/* cURL snippet */}
          {currentSub && (selectedKeyId || rawKeyInput) && (
            <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/8">
                <span className="text-[10px] text-[#555] uppercase tracking-wider">cURL equivalent</span>
                <button
                  onClick={() => {
                    const curl = `curl -X ${method} "${currentSub.api.endpoint}${pathSuffix}" \\\n  -H "Authorization: Bearer ${displayKey}" \\\n  -H "Content-Type: application/json"`;
                    navigator.clipboard.writeText(curl);
                    toast.success('cURL command copied');
                  }}
                  className="text-[#555] hover:text-[#B0B0B0] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-4 py-3 overflow-x-auto">
                <code className="text-xs font-mono text-[#B0B0B0] whitespace-pre">
{`curl -X ${method} "${currentSub.api.endpoint}${pathSuffix}" \\
  -H "Authorization: Bearer ${displayKey}" \\
  -H "Content-Type: application/json"`}
                </code>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
