import prisma from '@/lib/prisma';
import type { SubscriptionInput, SubscriptionWithDetails } from '@/types';

export class SubscriptionService {
  /**
   * Subscribe a user to an API.
   * If already subscribed (ACTIVE), tops up quota instead of creating duplicate.
   * Quota is valid indefinitely — no expiry date.
   */
  static async subscribe(userId: string, input: SubscriptionInput) {
    const api = await prisma.api.findFirst({
      where: { id: input.apiId, status: 'PUBLISHED', deletedAt: null },
    });

    if (!api) {
      throw new Error('API not available');
    }

    // Check for existing active subscription (no expiry check)
    const existing = await prisma.subscription.findFirst({
      where: {
        userId,
        apiId: input.apiId,
        status: 'ACTIVE',
        deletedAt: null,
      },
    });

    if (existing) {
      // Accumulate quota into same subscription
      const updated = await prisma.subscription.update({
        where: { id: existing.id },
        data: {
          totalQuota: { increment: api.quotaPackSize },
          remainingQuota: { increment: api.quotaPackSize },
        },
        include: { api: true },
      });

      await prisma.quotaTransaction.create({
        data: {
          subscriptionId: existing.id,
          type: 'CREDIT',
          amount: api.quotaPackSize,
          balanceAfter: updated.remainingQuota,
          reason: 'Top-up purchase',
        },
      });

      return { subscription: updated, isNew: false };
    }

    // Create new subscription with PENDING status (payment not yet confirmed)
    const subscription = await prisma.subscription.create({
      data: {
        userId,
        apiId: input.apiId,
        totalQuota: api.quotaPackSize,
        remainingQuota: api.quotaPackSize,
        originalQuota: api.quotaPackSize,
        status: 'PENDING',
      },
      include: { api: true },
    });

    return { subscription, isNew: true };
  }

  /**
   * Activate a pending subscription after payment confirmation.
   */
  static async activateSubscription(subscriptionId: string, userId: string) {
    const subscription = await prisma.subscription.findFirst({
      where: { id: subscriptionId, userId, deletedAt: null },
    });

    if (!subscription) throw new Error('Subscription not found');

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'ACTIVE' },
      include: { api: true },
    });

    await prisma.quotaTransaction.create({
      data: {
        subscriptionId,
        type: 'CREDIT',
        amount: subscription.originalQuota,
        balanceAfter: subscription.remainingQuota,
        reason: 'Initial subscription — payment confirmed',
      },
    });

    await prisma.activityFeed.create({
      data: {
        userId,
        type: 'SUBSCRIPTION_CREATED',
        title: `Subscribed to ${updated.api.name}`,
        description: `You now have ${updated.remainingQuota} API calls available. Valid indefinitely.`,
        metadata: { apiId: updated.api.id, apiName: updated.api.name },
      },
    });

    return updated;
  }

  static async getUserSubscriptions(userId: string): Promise<SubscriptionWithDetails[]> {
    const subs = await prisma.subscription.findMany({
      where: { userId, deletedAt: null },
      include: {
        api: { select: { id: true, name: true, slug: true, endpoint: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return subs as unknown as SubscriptionWithDetails[];
  }

  static async getSubscriptionById(id: string, userId: string) {
    return prisma.subscription.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        api: true,
        quotaTransactions: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
  }

  static async topUpSubscription(
    subscriptionId: string,
    userId: string,
    amount: number
  ) {
    const subscription = await prisma.subscription.findFirst({
      where: { id: subscriptionId, userId, status: 'ACTIVE', deletedAt: null },
    });

    if (!subscription) throw new Error('Active subscription not found');

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        totalQuota: { increment: amount },
        remainingQuota: { increment: amount },
      },
    });

    await prisma.quotaTransaction.create({
      data: {
        subscriptionId,
        type: 'CREDIT',
        amount,
        balanceAfter: updated.remainingQuota,
        reason: 'Manual top-up',
      },
    });

    return updated;
  }
}
