import { PageHeader } from '@/components/ui/page-header';
import { ApiForm } from '@/components/admin/api-form';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NewApiPage() {
  return (
    <div>
      <Link href="/admin/apis" className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#B0B0B0] transition-colors mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to APIs
      </Link>
      <PageHeader title="Create New API" description="Add a new API to the marketplace" />
      <div className="mt-6">
        <ApiForm mode="create" />
      </div>
    </div>
  );
}
