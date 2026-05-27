import prisma from '@/lib/prisma';

/**
 * Check if an API can be deleted.
 * Business rule: APIs CANNOT be deleted if any active subscribers exist.
 * Use archiving (status = ARCHIVED) as the alternative.
 */
export async function canDeleteApi(apiId: string): Promise<boolean> {
  const count = await prisma.subscription.count({
    where: {
      apiId,
      status: 'ACTIVE',
      deletedAt: null,
    },
  });
  return count === 0;
}

export async function getApiSubscriberCount(apiId: string): Promise<number> {
  return prisma.subscription.count({
    where: {
      apiId,
      status: 'ACTIVE',
      deletedAt: null,
    },
  });
}

export async function archiveApi(
  apiId: string,
  adminId: string,
  reason?: string
): Promise<void> {
  await prisma.api.update({
    where: { id: apiId },
    data: { status: 'ARCHIVED' },
  });

  await prisma.adminAction.create({
    data: {
      adminId,
      action: 'UPDATE',
      targetType: 'API',
      targetId: apiId,
      reason: reason ?? 'API archived (has active subscribers)',
    },
  });
}
