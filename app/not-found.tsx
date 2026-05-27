import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="mb-6">
          <span className="text-8xl font-black bg-gradient-to-r from-[#6E3AFA] to-[#2DD4BF] bg-clip-text text-transparent">
            404
          </span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-3">Page not found</h1>
        <p className="text-[#94A3B8] mb-8 leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/marketplace"
            className="px-5 py-2.5 rounded-lg bg-[#6E3AFA] hover:bg-[#5B2DD6] text-white text-sm font-medium transition-colors"
          >
            Browse Marketplace
          </Link>
          <Link
            href="/dashboard"
            className="px-5 py-2.5 rounded-lg border border-[#1E293B] hover:border-[#334155] text-[#CBD5E1] text-sm font-medium transition-colors"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
