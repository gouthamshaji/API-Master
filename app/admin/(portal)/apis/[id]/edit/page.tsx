import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { ApiForm } from '@/components/admin/api-form';
import prisma from '@/lib/prisma';

async function getApi(id: string) {
  return prisma.api.findFirst({
    where: { id, deletedAt: null },
    include: { category: { select: { id: true, name: true } } },
  });
}

export default async function EditApiPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const api = await getApi(id);
  if (!api) notFound();

  return (
    <div>
      <Link href="/admin/apis" className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#B0B0B0] transition-colors mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to APIs
      </Link>
      <PageHeader title={`Edit: ${api.name}`} description="Update this API's details and settings" />
      <div className="mt-6">
        <ApiForm
          mode="edit"
          initial={{
            id:            api.id,
            name:          api.name,
            slug:          api.slug,
            description:   api.description,
            categoryId:    api.categoryId,
            endpoint:      api.endpoint,
            method:        api.method ?? 'GET',
            version:       api.version,
            pricingLabel:  api.pricingLabel,
            quotaPackSize: api.quotaPackSize,
            mockResponse:  JSON.stringify(api.mockResponse, null, 2),
            status:        api.status,
          }}
        />
      </div>
    </div>
  );
}
