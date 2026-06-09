import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { CheckoutClient } from '@/components/marketplace/checkout-client';
import prisma from '@/lib/prisma';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'apimaster-secret-change-in-production'
);

async function getApi(apiId: string) {
  return prisma.api.findFirst({
    where: { id: apiId, status: 'PUBLISHED', deletedAt: null },
    include: { category: { select: { name: true } } },
  });
}

async function getExistingSubscription(apiId: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId as string;
    return prisma.subscription.findFirst({
      where: { userId, apiId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, remainingQuota: true },
    });
  } catch {
    return null;
  }
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ apiId: string }>;
}) {
  const { apiId } = await params;
  const [api, existingSub] = await Promise.all([
    getApi(apiId),
    getExistingSubscription(apiId),
  ]);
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
      isTopup={!!existingSub}
      currentRemaining={existingSub?.remainingQuota ?? null}
    />
  );
}
