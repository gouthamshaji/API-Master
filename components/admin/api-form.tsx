'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Save, Loader2, AlertCircle, Code2, Globe,
  FileText, DollarSign, Zap, Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Category { id: string; name: string; slug: string; }

interface ApiFormValues {
  id?:           string;
  name:          string;
  slug:          string;
  description:   string;
  categoryId:    string;
  endpoint:      string;
  method:        string;
  version:       string;
  pricingLabel:  string;
  quotaPackSize: number;
  mockResponse:  string;
  status:        string;
}

interface ApiFormProps {
  initial?: ApiFormValues;
  mode: 'create' | 'edit';
}

function slugify(str: string) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const DEFAULT_MOCK = JSON.stringify({
  success: true,
  data: {
    message: 'Hello from APIMaster!',
    timestamp: new Date().toISOString(),
  },
}, null, 2);

// ── Module-level sub-components ───────────────────────────────────────────────
// IMPORTANT: These MUST stay outside ApiForm. Defining components inside a
// parent component creates a new function reference on every render, which
// causes React to unmount+remount the element (destroying focus on each keystroke).

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      {children}
    </div>
  );
}

function FormInput({ icon: Icon, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ElementType }) {
  return (
    <div className="relative">
      {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />}
      <input
        {...props}
        className={cn(
          'w-full bg-[#1A1A1A] border border-white/10 rounded-lg py-2.5 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all',
          Icon ? 'pl-9 pr-4' : 'px-4'
        )}
      />
    </div>
  );
}

// Separate component with its own local string state so the parent form
// does NOT re-render on every keystroke — prevents focus-loss on each digit.
function QuotaInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [raw, setRaw] = useState(value > 0 ? String(value) : '');

  // Sync if parent resets the form
  useEffect(() => { setRaw(value > 0 ? String(value) : ''); }, [value]);

  return (
    <div className="relative">
      <Zap className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#555]" />
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        placeholder="e.g. 100"
        value={raw}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, '');
          setRaw(digits);
        }}
        onBlur={() => {
          const v = parseInt(raw, 10);
          const clamped = isNaN(v) || v < 1 ? 1 : v;
          setRaw(String(clamped));
          onChange(clamped);
        }}
        required
        className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
      />
    </div>
  );
}

export function ApiForm({ initial, mode }: ApiFormProps) {
  const router = useRouter();
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');
  const [categories,  setCategories]  = useState<Category[]>([]);
  const [jsonError,   setJsonError]   = useState('');
  const [slugManual,  setSlugManual]  = useState(!!initial?.slug);

  const [form, setForm] = useState<ApiFormValues>({
    name:          initial?.name          ?? '',
    slug:          initial?.slug          ?? '',
    description:   initial?.description   ?? '',
    categoryId:    initial?.categoryId    ?? '',
    endpoint:      initial?.endpoint      ?? 'https://api.example.com/v1',
    method:        initial?.method        ?? 'GET',
    version:       initial?.version       ?? '1.0.0',
    pricingLabel:  initial?.pricingLabel  ?? '$9.99',
    quotaPackSize: initial?.quotaPackSize ?? 10000,
    mockResponse:  initial?.mockResponse  ?? DEFAULT_MOCK,
    status:        initial?.status        ?? 'DRAFT',
  });

  useEffect(() => {
    fetch('/api/marketplace/categories')
      .then((r) => r.json())
      .then((j) => { if (j.success) setCategories(j.data); })
      .catch(() => {});
  }, []);

  const set = (key: keyof ApiFormValues, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'name' && !slugManual) next.slug = slugify(String(value));
      return next;
    });
  };

  const validateJson = (val: string) => {
    try { JSON.parse(val); setJsonError(''); return true; }
    catch (e) { setJsonError(e instanceof Error ? e.message : 'Invalid JSON'); return false; }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!validateJson(form.mockResponse)) return;

    setSaving(true);
    try {
      let parsedResponse: unknown;
      try { parsedResponse = JSON.parse(form.mockResponse); }
      catch { parsedResponse = {}; }

      const url    = mode === 'create' ? '/api/admin/apis' : `/api/admin/apis/${initial?.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';

      const res  = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, mockResponse: parsedResponse }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Save failed');

      toast.success(mode === 'create' ? 'API created!' : 'API updated!');
      router.push('/admin/apis');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  // Field and Input are defined at module scope (below) to keep stable
  // component references across renders and prevent focus loss.

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Basic info */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/8">
          <Code2 className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Basic Information</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="API Name" required>
            <FormInput
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Weather Data API"
              required
            />
          </Field>

          <Field label="Slug (URL path)" required>
            <div className="relative">
              <input
                value={form.slug}
                onChange={(e) => { setSlugManual(true); set('slug', slugify(e.target.value)); }}
                placeholder="weather-data-api"
                required
                pattern="[a-z0-9-]+"
                className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono text-[#B0B0B0] placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
              />
            </div>
          </Field>
        </div>

        <Field label="Description" required>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Describe what this API does, its features, and typical use cases…"
            required
            rows={3}
            className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#6C5CE7]/60 transition-all resize-none"
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Category" required>
            <select
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              required
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#6C5CE7]/60 transition-all"
            >
              <option value="">Select a category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>

          <Field label="Version">
            <FormInput value={form.version} onChange={(e) => set('version', e.target.value)} placeholder="1.0.0" />
          </Field>
        </div>
      </div>

      {/* Technical */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/8">
          <Globe className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Technical Details</h2>
        </div>

        <Field label="HTTP Method" required>
          <div className="flex gap-2">
            {(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set('method', m)}
                className={cn(
                  'flex-1 py-2.5 rounded-lg border text-xs font-bold transition-all',
                  form.method === m
                    ? m === 'GET'    ? 'bg-[#00B894]/15 border-[#00B894]/40 text-[#00B894]'
                    : m === 'POST'   ? 'bg-[#6C5CE7]/15 border-[#6C5CE7]/40 text-[#A78BFA]'
                    : m === 'DELETE' ? 'bg-[#D63031]/15 border-[#D63031]/40 text-[#FF7675]'
                    : 'bg-[#74B9FF]/15 border-[#74B9FF]/40 text-[#74B9FF]'
                    : 'border-white/8 text-[#555] hover:border-white/15 hover:text-[#B0B0B0]'
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Base Endpoint URL" required>
          <FormInput icon={Globe} value={form.endpoint} onChange={(e) => set('endpoint', e.target.value)} placeholder="https://api.example.com/v1/data" required type="url" />
        </Field>
      </div>

      {/* Pricing */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-white/8">
          <DollarSign className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Pricing & Quota</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Price label" required>
            <FormInput icon={DollarSign} value={form.pricingLabel} onChange={(e) => set('pricingLabel', e.target.value)} placeholder="$9.99" required />
          </Field>

          <Field label="Quota pack size (calls)" required>
            <QuotaInput value={form.quotaPackSize} onChange={(v) => set('quotaPackSize', v)} />
          </Field>
        </div>
      </div>

      {/* Mock response */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-white/8">
          <FileText className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Mock Response</h2>
          <span className="text-[10px] text-[#555]">returned by /api/v1/invoke</span>
        </div>

        <textarea
          value={form.mockResponse}
          onChange={(e) => { set('mockResponse', e.target.value); validateJson(e.target.value); }}
          rows={10}
          spellCheck={false}
          className={cn(
            'w-full bg-[#0D0D0D] border rounded-lg px-4 py-3 text-xs font-mono text-[#B0B0B0] focus:outline-none resize-y transition-all leading-relaxed',
            jsonError ? 'border-red-500/40 focus:border-red-500/60' : 'border-white/8 focus:border-[#6C5CE7]/60'
          )}
        />
        {jsonError && (
          <p className="text-xs text-red-400 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> {jsonError}
          </p>
        )}
      </div>

      {/* Status */}
      <div className="bg-[#121212] border border-white/8 rounded-xl p-5">
        <div className="flex items-center gap-2 pb-3 border-b border-white/8 mb-4">
          <Tag className="w-4 h-4 text-[#6C5CE7]" />
          <h2 className="text-sm font-semibold text-white">Publication Status</h2>
        </div>
        <div className="flex gap-3 flex-wrap">
          {[
            { value: 'DRAFT',     label: 'Draft',     desc: 'Not visible in marketplace'           },
            { value: 'PUBLISHED', label: 'Published', desc: 'Visible and open for subscriptions'   },
            { value: 'ARCHIVED',  label: 'Archived',  desc: 'Hidden, existing subscribers kept'    },
          ].map(({ value, label, desc }) => (
            <button
              key={value}
              type="button"
              onClick={() => set('status', value)}
              className={cn(
                'flex-1 min-w-[140px] text-left px-4 py-3 rounded-xl border transition-all',
                form.status === value
                  ? value === 'PUBLISHED' ? 'bg-[#00B894]/10 border-[#00B894]/30 text-white'
                  : value === 'ARCHIVED'  ? 'bg-[#555]/10 border-[#555]/30 text-[#B0B0B0]'
                  : 'bg-[#6C5CE7]/10 border-[#6C5CE7]/30 text-white'
                  : 'border-white/8 text-[#555] hover:border-white/15 hover:text-[#B0B0B0]'
              )}
            >
              <p className="text-sm font-semibold">{label}</p>
              <p className="text-[10px] mt-0.5">{desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Submit */}
      <div className="flex gap-3">
        <button type="button" onClick={() => router.push('/admin/apis')}
          className="bg-transparent border border-white/10 text-[#B0B0B0] hover:text-white hover:border-white/20 px-6 py-3 rounded-xl text-sm transition-all">
          Cancel
        </button>
        <button type="submit" disabled={saving || !!jsonError}
          className="flex items-center gap-2 bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold px-6 py-3 rounded-xl text-sm transition-all shadow-[0_0_16px_rgba(108,92,231,0.25)] disabled:opacity-60 disabled:cursor-not-allowed">
          {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <><Save className="w-4 h-4" /> {mode === 'create' ? 'Create API' : 'Save changes'}</>}
        </button>
      </div>
    </form>
  );
}
