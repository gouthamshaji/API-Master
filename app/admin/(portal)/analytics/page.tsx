import Link from 'next/link';
import { BarChart3, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';

export default function AdminAnalyticsPage() {
  return (
    <div>
      <PageHeader title="Platform Analytics" description="Global traffic and performance trends" />
      <div className="mt-6 bg-[#121212] border border-white/8 rounded-2xl p-14 flex flex-col items-center gap-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center">
          <BarChart3 className="w-8 h-8 text-[#6C5CE7]" strokeWidth={1.5} />
        </div>
        <div>
          <p className="text-white font-bold text-lg mb-1">Platform Analytics</p>
          <p className="text-sm text-[#666]">See per-API analytics from the Manage APIs screen.</p>
        </div>
        <Link href="/admin/apis" className="flex items-center gap-2 text-sm text-[#6C5CE7] hover:text-[#A78BFA] transition-colors">
          Go to Manage APIs <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
