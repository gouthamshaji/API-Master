import { Settings } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';

export default function AdminSettingsPage() {
  return (
    <div>
      <PageHeader title="Admin Settings" description="Platform configuration and preferences" />
      <div className="mt-6 bg-[#121212] border border-white/8 rounded-2xl p-14 flex flex-col items-center gap-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7]/10 border border-[#6C5CE7]/20 flex items-center justify-center">
          <Settings className="w-8 h-8 text-[#6C5CE7]" strokeWidth={1.5} />
        </div>
        <p className="text-white font-bold text-lg">Settings coming soon</p>
        <p className="text-sm text-[#666]">Platform-wide configuration options will appear here.</p>
      </div>
    </div>
  );
}
