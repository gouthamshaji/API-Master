'use client';

import { useEffect } from 'react';
import Link from 'next/link';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AdminPortalError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('[Admin] Error:', error);
  }, [error]);

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center max-w-sm">
        <div className="w-14 h-14 rounded-full bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mx-auto mb-5">
          <svg className="w-7 h-7 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-white mb-2">Admin panel error</h2>
        <p className="text-sm text-[#64748B] mb-6 leading-relaxed">
          {error.message || 'Failed to load this admin section.'}
        </p>
        {error.digest && (
          <p className="text-xs text-[#475569] mb-4 font-mono">ID: {error.digest}</p>
        )}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="px-4 py-2 rounded-lg bg-[#6E3AFA] hover:bg-[#5B2DD6] text-white text-sm font-medium transition-colors"
          >
            Retry
          </button>
          <Link
            href="/admin/dashboard"
            className="px-4 py-2 rounded-lg border border-[#1E293B] hover:border-[#334155] text-[#94A3B8] text-sm transition-colors"
          >
            Admin home
          </Link>
        </div>
      </div>
    </div>
  );
}
