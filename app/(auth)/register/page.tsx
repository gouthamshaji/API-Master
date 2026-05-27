'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Zap, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'One uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'One lowercase letter', met: /[a-z]/.test(password) },
    { label: 'One number', met: /[0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.met).length;

  if (!password) return null;

  const colors = ['bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-green-500', 'bg-green-500'];
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];

  return (
    <div className="mt-2 space-y-2">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all ${i < score ? colors[score] : 'bg-white/10'}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        {checks.map((c) => (
          <div key={c.label} className="flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3 h-3 shrink-0 transition-colors ${c.met ? 'text-green-400' : 'text-[#444]'}`}
            />
            <span className={`text-xs transition-colors ${c.met ? 'text-[#B0B0B0]' : 'text-[#555]'}`}>
              {c.label}
            </span>
          </div>
        ))}
      </div>
      {score === 4 && (
        <p className="text-xs text-green-400 font-medium">{labels[score]} password</p>
      )}
    </div>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const validate = (): string => {
    if (!form.name.trim() || form.name.length < 2) return 'Name must be at least 2 characters';
    if (!form.email) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Invalid email address';
    if (form.password.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(form.password)) return 'Password must contain an uppercase letter';
    if (!/[a-z]/.test(form.password)) return 'Password must contain a lowercase letter';
    if (!/[0-9]/.test(form.password)) return 'Password must contain a number';
    if (form.password !== form.confirm) return 'Passwords do not match';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) { setError(validationError); return; }
    setError('');
    setLoading(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      toast.success('Account created! Welcome to APIMaster.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[440px]">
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
          <h1 className="text-2xl font-bold text-white">Create your account</h1>
          <p className="text-[#B0B0B0] text-sm mt-1">Join APIMaster and start building today</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-4 py-3 mb-5 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Full name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="John Doe"
              autoComplete="name"
              disabled={loading}
              className="w-full bg-[#1A1A1A] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#666] focus:outline-none focus:border-[#6C5CE7] focus:ring-1 focus:ring-[#6C5CE7]/30 transition-all disabled:opacity-50"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Email address</label>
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
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Create a strong password"
                autoComplete="new-password"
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
            <PasswordStrength password={form.password} />
          </div>

          {/* Confirm */}
          <div>
            <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">Confirm password</label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              placeholder="Repeat your password"
              autoComplete="new-password"
              disabled={loading}
              className={`w-full bg-[#1A1A1A] border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#666] focus:outline-none focus:ring-1 transition-all disabled:opacity-50 ${
                form.confirm && form.confirm !== form.password
                  ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/20'
                  : form.confirm && form.confirm === form.password
                  ? 'border-green-500/50 focus:border-green-500 focus:ring-green-500/20'
                  : 'border-white/10 focus:border-[#6C5CE7] focus:ring-[#6C5CE7]/30'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#6C5CE7] hover:bg-[#5649C0] text-white font-semibold py-2.5 rounded-lg text-sm transition-all duration-150 flex items-center justify-center gap-2 mt-2 shadow-[0_0_20px_rgba(108,92,231,0.25)] hover:shadow-[0_0_24px_rgba(108,92,231,0.4)] disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#6C5CE7]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating account…
              </>
            ) : (
              'Create account'
            )}
          </button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/8" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-[#121212] px-2 text-[#666]">Already have an account?</span>
          </div>
        </div>

        <Link
          href="/login"
          className="block w-full text-center bg-transparent border border-white/12 hover:border-white/20 hover:bg-white/4 text-[#B0B0B0] hover:text-white font-medium py-2.5 rounded-lg text-sm transition-all"
        >
          Sign in instead
        </Link>
      </div>

      <p className="text-center text-xs text-[#555] mt-6">
        By creating an account you agree to our{' '}
        <span className="text-[#6C5CE7]">Terms of Service</span> and{' '}
        <span className="text-[#6C5CE7]">Privacy Policy</span>.
      </p>
    </div>
  );
}
