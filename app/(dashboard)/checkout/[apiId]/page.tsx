import { notFound } from 'next/navigation';
import { CheckoutClient } from '@/components/marketplace/checkout-client';
import prisma from '@/lib/prisma';

async function getApi(apiId: string) {
  return prisma.api.findFirst({
    where: { id: apiId, status: 'PUBLISHED', deletedAt: null },
    include: { category: { select: { name: true } } },
  });
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ apiId: string }>;
}) {
  const { apiId } = await params;
  const api = await getApi(apiId);
  if (!api) notFound();

  const price = parseFloat((api.pricingLabel.match(/\$?([\d.]+)/) ?? ['0', '0'])[1]);

  return (
    <CheckoutClient
      api={{
        id: api.id,
        name: api.name,
        description: api.description,
        pricingLabel: api.pricingLabel,
        quotaPackSize: api.quotaPackSize,
        price,
        category: api.category?.name ?? null,
      }}
    />
  );
}
