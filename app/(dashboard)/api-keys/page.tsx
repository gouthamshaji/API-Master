'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Key, Plus, Copy, Trash2, CheckCircle2, AlertTriangle,
  Loader2, Eye, EyeOff, ShoppingBag, ArrowRight, X, Clock,
  Shield, AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonRow } from '@/components/ui/skeleton';
import { toast } from 'sonner';

// ── Types ──────────────────────────────────────────────────────────────────

interface ApiKey {
  id:             string;
  name:           string;
  keyPrefix:      string;
  keyLastFour:    string;
  isActive:       boolean;
  lastUsedAt:     string | null;
  createdAt:      string;
  revokedAt:      string | null;
  subscriptionId: string;
  api:            { id: string; name: string; slug: string };
}

interface Subscription {
  id:         string;
  status:     string;
  api:        { id: string; name: string; slug: string };
  remainingQuota: number;
  totalQuota:     number;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function timeAgo(date: string | null) {
  if (!date) return 'Never';
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60_000)    return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function maskKey(prefix: string, lastFour: string) {
  return `${prefix}${'•'.repeat(12)}${lastFour}`;
}

// ── Generate Key Modal ─────────────────────────────────────────────────────

function GenerateModal({
  subscriptions,
  onClose,
  onGenerated,
}: {
  subscriptions: Subscription[];
  onClose: () => void;
  onGenerated: (key: ApiKey & { rawKey: string }) => void;
}) {
  const [name,           setName]           = useState('');
  const [subscriptionId, setSubscriptionId] = useState(subscriptions[0]?.id ?? '');
  const [generating,     setGenerating]     = useState(false);
  const [error,          setError]          = useState('');

  const handleGenerate = async () => {
    if (!name.trim()) { setError('Please enter a name for the key'); return; }
    if (!subscriptionId) { setError('Please select a subscription'); return; }
    setError(''); setGenerating(true);
    try {
      const res  = await fetch('/api/api-keys/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), subscriptionId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to generate key');
      onGenerated(json.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate key');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#161616] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-[#6C5CE7]" />
            <span className="text-sm font-semibold text-white">Generate API Key</span>
          </div>
          <button onClick={onClose} className="text-[#666] hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Key name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Production, Development, Testing"
              maxLength={64}
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Subscription</label>
            <select
              value={subscriptionId}
              onChange={(e) => setSubscriptionId(e.target.value)}
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
            >
              {subscriptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.api.name} · {s.remainingQuota.toLocaleString()} calls left
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#FDCB6E]/8 border border-[#FDCB6E]/20 rounded-lg px-4 py-3">
            <div className="flex items-start gap-2 text-xs text-[#FDCB6E]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              The full key is shown <strong>once</strong> after generation. Store it securely.
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              onClick={onClose}
              className="flex-1 bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white hover:border-white/20 py-2.5 rounded-xl text-sm transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleGenerate}
              disabled={generating || !name.trim() || !subscriptionId}
              className="flex-1 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-[0_0_16px_rgba(108,92,231,0.25)]"
            >
              {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</> : <><Key className="w-4 h-4" /> Generate</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Key Reveal Modal (shown ONCE after generation) ─────────────────────────

function KeyRevealModal({
  apiKey,
  onClose,
}: {
  apiKey: ApiKey & { rawKey: string };
  onClose: () => void;
}) {
  const [copied,  setCopied]  = useState(false);
  const [visible, setVisible] = useState(true);

  const handleCopy = () => {
    navigator.clipboard.writeText(apiKey.rawKey);
    setCopied(true);
    toast.success('API key copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#161616] border border-[#00B894]/20 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-white/8 bg-[#00B894]/5">
          <CheckCircle2 className="w-5 h-5 text-[#00B894]" />
          <div>
            <p className="text-sm font-semibold text-white">API Key Generated</p>
            <p className="text-xs text-[#666]">{apiKey.name} · {apiKey.api?.name}</p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* ONE-TIME warning */}
          <div className="flex items-start gap-2 bg-amber-500/8 border border-amber-500/20 rounded-lg px-4 py-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-sm text-amber-300">
              <strong>This is the only time you&apos;ll see this key.</strong>{' '}
              Copy it now and store it somewhere safe. We do not store the raw key.
            </p>
          </div>

          {/* Key display */}
          <div className="bg-[#0D0D0D] border border-white/10 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-[#555] uppercase tracking-wider">Your API Key</span>
              <button
                onClick={() => setVisible(!visible)}
                className="text-[#555] hover:text-[#B0B0B0] transition-colors"
              >
                {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <code className="text-sm font-mono text-[#A78BFA] break-all leading-relaxed select-all">
              {visible ? apiKey.rawKey : maskKey(apiKey.keyPrefix, apiKey.keyLastFour)}
            </code>
          </div>

          {/* Copy button */}
          <button
            onClick={handleCopy}
            className={cn(
              'w-full flex items-center justify-center gap-2 font-semibold py-3 rounded-xl text-sm transition-all',
              copied
                ? 'bg-[#00B894]/15 border border-[#00B894]/30 text-[#00B894]'
                : 'bg-[#6C5CE7] hover:bg-[#5649C0] text-white shadow-[0_0_16px_rgba(108,92,231,0.3)]'
            )}
          >
            {copied ? <><CheckCircle2 className="w-4 h-4" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy API Key</>}
          </button>

          {/* Usage hint */}
          <div className="bg-[#1A1A1A] rounded-lg p-3">
            <p className="text-[10px] text-[#555] uppercase tracking-wider mb-1.5">Usage</p>
            <code className="text-xs text-[#B0B0B0] font-mono">
              Authorization: Bearer {apiKey.keyPrefix}••••{apiKey.keyLastFour}
            </code>
          </div>

          <button
            onClick={onClose}
            className="w-full bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white hover:border-white/20 py-2.5 rounded-xl text-sm transition-all"
          >
            I&apos;ve saved my key — close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Revoke Confirmation ────────────────────────────────────────────────────

function RevokeModal({
  apiKey,
  onClose,
  onRevoked,
}: {
  apiKey: ApiKey;
  onClose: () => void;
  onRevoked: (id: string) => void;
}) {
  const [revoking, setRevoking] = useState(false);

  const handleRevoke = async () => {
    setRevoking(true);
    try {
      const res  = await fetch(`/api/api-keys/${apiKey.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Revoke failed');
      toast.success(`Key "${apiKey.name}" revoked`);
      onRevoked(apiKey.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to revoke key');
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#161616] border border-red-500/20 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        <div className="p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
            <Trash2 className="w-6 h-6 text-red-400" />
          </div>
          <div>
            <p className="text-base font-bold text-white mb-1">Revoke &quot;{apiKey.name}&quot;?</p>
            <p className="text-sm text-[#666]">
              Any requests using this key will immediately return <code className="text-red-400">401 Unauthorized</code>.
              This cannot be undone.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white py-2.5 rounded-xl text-sm transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleRevoke}
              disabled={revoking}
              className="flex-1 bg-red-500/80 hover:bg-red-500 text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {revoking ? <><Loader2 className="w-4 h-4 animate-spin" /> Revoking…</> : 'Revoke key'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

export default function ApiKeysPage() {
  const [keys,          setKeys]          = useState<ApiKey[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [showGenerate,  setShowGenerate]  = useState(false);
  const [newKey,        setNewKey]        = useState<(ApiKey & { rawKey: string }) | null>(null);
  const [revoking,      setRevoking]      = useState<ApiKey | null>(null);

  const fetchKeys = useCallback(async () => {
    const [keysRes, subsRes] = await Promise.all([
      fetch('/api/api-keys'),
      fetch('/api/subscriptions'),
    ]);
    const [keysJson, subsJson] = await Promise.all([keysRes.json(), subsRes.json()]);
    if (keysJson.success) setKeys(keysJson.data);
    if (subsJson.success) {
      setSubscriptions(subsJson.data.filter((s: Subscription) => s.status === 'ACTIVE'));
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchKeys(); }, [fetchKeys]);

  const handleGenerated = (key: ApiKey & { rawKey: string }) => {
    setShowGenerate(false);
    setNewKey(key);
    fetchKeys();
  };

  const handleRevoked = (id: string) => {
    setKeys((prev) => prev.map((k) => k.id === id ? { ...k, isActive: false, revokedAt: new Date().toISOString() } : k));
    setRevoking(null);
  };

  const activeKeys   = keys.filter((k) => k.isActive);
  const revokedKeys  = keys.filter((k) => !k.isActive);

  if (loading) {
    return (
      <div>
        <PageHeader title="API Keys" description="Manage your API access keys" />
        <div className="space-y-2">{[...Array(4)].map((_, i) => <SkeletonRow key={i} />)}</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <PageHeader
          title="API Keys"
          description={`${activeKeys.length} active key${activeKeys.length !== 1 ? 's' : ''}`}
        />
        <button
          onClick={() => subscriptions.length > 0 ? setShowGenerate(true) : toast.error('Subscribe to an API first')}
          className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all shadow-[0_0_16px_rgba(108,92,231,0.25)]"
        >
          <Plus className="w-4 h-4" /> Generate Key
        </button>
      </div>

      {/* Empty state */}
      {keys.length === 0 && (
        <div className="bg-[#121212] border border-white/8 rounded-2xl p-14 flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center">
            <Key className="w-8 h-8 text-[#6C5CE7]" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-white font-bold text-lg mb-1">No API keys yet</p>
            <p className="text-sm text-[#666] max-w-sm">
              {subscriptions.length > 0
                ? 'Generate your first key to start calling subscribed APIs.'
                : 'Subscribe to an API first, then generate a key here.'}
            </p>
          </div>
          {subscriptions.length > 0 ? (
            <button
              onClick={() => setShowGenerate(true)}
              className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              <Plus className="w-4 h-4" /> Generate First Key
            </button>
          ) : (
            <a
              href="/marketplace"
              className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-all"
            >
              <ShoppingBag className="w-4 h-4" /> Browse APIs <ArrowRight className="w-4 h-4" />
            </a>
          )}
        </div>
      )}

      {/* Active keys */}
      {activeKeys.length > 0 && (
        <div className="bg-[#121212] border border-white/8 rounded-xl overflow-hidden mb-5">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/8">
            <div className="w-2 h-2 rounded-full bg-[#00B894]" />
            <h2 className="text-sm font-semibold text-white">Active Keys</h2>
            <span className="text-xs text-[#555]">({activeKeys.length})</span>
          </div>

          {/* Table header */}
          <div className="hidden sm:grid grid-cols-[1fr_10rem_10rem_7rem_8rem_6rem] gap-3 px-5 py-2.5 border-b border-white/5 text-[10px] font-semibold text-[#555] uppercase tracking-wider">
            <span>Key</span><span>API</span><span>Masked key</span><span>Last used</span><span>Created</span><span />
          </div>

          <div className="divide-y divide-white/5">
            {activeKeys.map((key) => (
              <div key={key.id} className="group grid grid-cols-1 sm:grid-cols-[1fr_10rem_10rem_7rem_8rem_6rem] gap-3 px-5 py-4 items-center hover:bg-[#1A1A1A] transition-colors">
                {/* Name */}
                <div>
                  <p className="text-sm font-semibold text-white">{key.name}</p>
                  <p className="text-xs text-[#666] mt-0.5">{key.api.name}</p>
                </div>

                {/* API */}
                <span className="text-xs text-[#B0B0B0] hidden sm:block truncate">{key.api.name}</span>

                {/* Masked key */}
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-[#666]">
                    {maskKey(key.keyPrefix, key.keyLastFour)}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`${key.keyPrefix}...${key.keyLastFour}`);
                      toast.success('Key ID copied');
                    }}
                    className="opacity-0 group-hover:opacity-100 text-[#555] hover:text-[#A78BFA] transition-all"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Last used */}
                <div className="flex items-center gap-1.5 text-xs text-[#666]">
                  <Clock className="w-3 h-3" />
                  {timeAgo(key.lastUsedAt)}
                </div>

                {/* Created */}
                <span className="text-xs text-[#555]">
                  {new Date(key.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                </span>

                {/* Revoke button */}
                <div className="flex justify-end">
                  <button
                    onClick={() => setRevoking(key)}
                    className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-xs text-[#555] hover:text-red-400 transition-all px-2 py-1 rounded border border-transparent hover:border-red-500/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security tips */}
      {activeKeys.length > 0 && (
        <div className="bg-[#121212] border border-white/8 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-[#6C5CE7]" />
            <p className="text-sm font-semibold text-white">Security tips</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#666]">
            {[
              'Never share your API key in public repositories or client-side code.',
              'Rotate keys regularly — revoke old ones as soon as they are no longer in use.',
              'Each key is tied to a specific subscription — use different keys per environment.',
            ].map((tip) => (
              <div key={tip} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00B894] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Revoked keys */}
      {revokedKeys.length > 0 && (
        <div className="mt-5 bg-[#121212] border border-white/8 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/8">
            <AlertTriangle className="w-3.5 h-3.5 text-[#555]" />
            <h2 className="text-sm font-semibold text-[#666]">Revoked Keys</h2>
            <span className="text-xs text-[#555]">({revokedKeys.length})</span>
          </div>
          <div className="divide-y divide-white/5">
            {revokedKeys.map((key) => (
              <div key={key.id} className="flex items-center gap-4 px-5 py-3 opacity-50">
                <div className="w-2 h-2 rounded-full bg-[#555] shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-[#666] line-through">{key.name}</span>
                  <span className="text-xs text-[#444] ml-2">{key.api.name}</span>
                </div>
                <code className="text-xs font-mono text-[#444]">{maskKey(key.keyPrefix, key.keyLastFour)}</code>
                <span className="text-xs text-[#444]">Revoked {timeAgo(key.revokedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      {showGenerate && (
        <GenerateModal
          subscriptions={subscriptions}
          onClose={() => setShowGenerate(false)}
          onGenerated={handleGenerated}
        />
      )}
      {newKey && (
        <KeyRevealModal
          apiKey={newKey}
          onClose={() => setNewKey(null)}
        />
      )}
      {revoking && (
        <RevokeModal
          apiKey={revoking}
          onClose={() => setRevoking(null)}
          onRevoked={handleRevoked}
        />
      )}
    </div>
  );
}
