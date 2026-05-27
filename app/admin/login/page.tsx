'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

function AdminLoginContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Please fill in all fields'); return; }
    setError('');
    setLoading(true);

    try {
      const res  = await fetch('/api/auth/login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: form.email, password: form.password }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.error ?? 'Login failed');
      }

      const role = json.data?.user?.role;

      if (role !== 'ADMIN') {
        // The cookie was set — clean it up before showing the error
        await fetch('/api/auth/logout', { method: 'POST' });
        setError('This portal is restricted to administrators. Please use the regular sign-in.');
        toast.error('Admin access required');
        return;
      }

      toast.success('Welcome back, Admin!');
      const from = searchParams.get('from');
      const dest = from && from.startsWith('/admin') ? from : '/admin/dashboard';
      router.push(dest);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setError(message === 'Invalid credentials' ? 'Invalid admin credentials' : message);
      toast.error('Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px]">
        {/* Brand */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6C5CE7] to-[#00B894] flex items-center justify-center shadow-[0_0_24px_rgba(108,92,231,0.4)]">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-lg font-bold text-white leading-none">APIMaster</div>
            <div className="text-xs text-[#6C5CE7] font-medium leading-none mt-0.5">Admin Portal</div>
          </div>
        </div>

        {/* Card */}
        <div className="bg-[#121212] border border-[#6C5CE7]/20 rounded-2xl p-8 shadow-[0_20px_40px_rgba(0,0,0,0.6)]">
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-white/8">
            <div className="w-1 h-10 rounded-full bg-[#6C5CE7]" />
            <div>
              <h1 className="text-xl font-bold text-white">Admin Sign In</h1>
              <p className="text-xs text-[#666] mt-0.5">Restricted access — administrators only</p>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-5 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">
                Admin email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="admin@apimaster.com"
                autoComplete="email"
                disabled={loading}
                className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7] focus:ring-1 focus:ring-[#6C5CE7]/30 transition-all disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  disabled={loading}
                  className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 pr-10 text-white text-sm placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7] focus:ring-1 focus:ring-[#6C5CE7]/30 transition-all disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#666] hover:text-[#B0B0B0] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-2.5 rounded-lg text-sm transition-all duration-150 flex items-center justify-center gap-2 mt-2 shadow-[0_0_20px_rgba(108,92,231,0.25)] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying…
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Sign in as Admin
                </>
              )}
            </button>
          </form>
        </div>

        <div className="text-center mt-6 space-y-2">
          <p className="text-xs text-[#666]">
            Not an admin?{' '}
            <Link href="/login" className="text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
              User sign in
            </Link>
          </p>
          {process.env.NODE_ENV === 'development' && (
            <p className="text-xs text-[#444] font-mono">
              dev: admin@apimaster.com / Admin@123
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0A0A0A]" />}>
      <AdminLoginContent />
    </Suspense>
  );
}
