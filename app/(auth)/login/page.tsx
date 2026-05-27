'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Zap, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';

function LoginContent() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
  const from = searchParams.get('from') ?? '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.email || !form.password) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px]">
      {/* Brand */}
      <div className="flex items-center justify-center gap-2 mb-8">
        <div className="w-9 h-9 rounded-lg bg-[#6C5CE7] flex items-center justify-center shadow-[0_0_20px_rgba(108,92,231,0.4)]">
          <Zap className="w-5 h-5 text-white" fill="white" />
        </div>
        <span className="text-xl font-bold text-white tracking-tight">APIMaster</span>
      </div>

      {/* Card */}
      <div className="bg-[#121212] border border-white/10 rounded-2xl p-8 shadow-[0_20px_40px_rgba(0,0,0,0.6)]">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="text-[#B0B0B0] text-sm mt-1">Sign in to your APIMaster account</p>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-5 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">
              Email address
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              autoComplete="email"
              disabled={loading}
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7] focus:ring-1 focus:ring-[#6C5CE7]/30 transition-all disabled:opacity-50"
            />
          </div>

          {/* Password */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-[#B0B0B0]">
                Password
              </label>
              <Link
                href="#"
                className="text-xs text-[#6C5CE7] hover:text-[#A78BFA] transition-colors"
                onClick={(e) => { e.preventDefault(); toast.info('Contact support to reset your password.'); }}
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Enter your password"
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

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-2.5 rounded-lg text-sm transition-all duration-150 flex items-center justify-center gap-2 mt-2 shadow-[0_0_20px_rgba(108,92,231,0.25)] hover:shadow-[0_0_24px_rgba(108,92,231,0.4)] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#6C5CE7]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/8" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-[#121212] px-2 text-[#666]">New to APIMaster?</span>
          </div>
        </div>

        <Link
          href="/register"
          className="block w-full text-center bg-transparent border border-white/12 hover:border-white/20 hover:bg-white/4 text-[#B0B0B0] hover:text-white font-medium py-2.5 rounded-lg text-sm transition-all"
        >
          Create an account
        </Link>
      </div>

      {/* Admin link */}
      <p className="text-center text-xs text-[#666] mt-6">
        Admin?{' '}
        <Link href="/admin/login" className="text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
          Sign in here
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-[420px] h-96 animate-pulse bg-[#121212] rounded-2xl" />}>
      <LoginContent />
    </Suspense>
  );
}
