import prisma from '@/lib/prisma';
import type { PaymentInput, PaymentResponse } from '@/types';

/**
 * DUMMY payment service — always succeeds for MVP.
 * No real payment processing. All charges are simulated.
 */
export class PaymentService {
  static async createPayment(
    userId: string,
    input: PaymentInput
  ): Promise<PaymentResponse> {
    const subscription = await prisma.subscription.findFirst({
      where: { id: input.subscriptionId, userId, deletedAt: null },
      include: { api: true },
    });

    if (!subscription) {
      throw new Error('Subscription not found');
    }

    const orderNumber = `SUB-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()}`;

    const price = PaymentService.extractPrice(subscription.api.pricingLabel);

    const payment = await prisma.payment.create({
      data: {
        subscriptionId: input.subscriptionId,
        userId,
        amount: price,
        currency: 'USD',
        status: 'PENDING',
        paymentMethod: input.paymentMethod,
        orderNumber,
        metadata: {
          cardLastFour: input.cardDetails?.number.slice(-4) ?? null,
          apiName: subscription.api.name,
        },
      },
    });

    // Simulate payment processing delay (mock — always succeeds)
    await new Promise((resolve) => setTimeout(resolve, 800));

    const completed = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        transactionId: `txn_${Math.random().toString(36).substring(2, 18)}`,
      },
    });

    // Activate subscription after payment
    if (subscription.status === 'PENDING') {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'ACTIVE' },
      });

      await prisma.quotaTransaction.create({
        data: {
          subscriptionId: subscription.id,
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
          title: `Subscribed to ${subscription.api.name}`,
          description: `${subscription.remainingQuota} API calls available. Valid indefinitely.`,
          metadata: { apiId: subscription.api.id },
        },
      });
    }

    return {
      id: completed.id,
      orderNumber: completed.orderNumber,
      amount: Number(completed.amount),
      currency: completed.currency,
      status: completed.status,
      paymentMethod: completed.paymentMethod,
      createdAt: completed.createdAt,
      completedAt: completed.completedAt,
    };
  }

  static async getPaymentsByUser(userId: string) {
    return prisma.payment.findMany({
      where: { userId },
      include: {
        subscription: {
          include: { api: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private static extractPrice(pricingLabel: string): number {
    const match = pricingLabel.match(/\$?([\d.]+)/);
    return match ? parseFloat(match[1]) : 0;
  }
}
