import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { SubscriptionService } from '@/services/subscription.service';
import prisma from '@/lib/prisma';

const schema = z.object({
  apiId: z.string().min(1, 'apiId is required'),
});

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const result = await SubscriptionService.subscribe(auth.user.userId, parsed.data);

    // If user already has an active subscription, guide them to use top-up
    if (!result.isNew) {
      return NextResponse.json(
        {
          success: false,
          error: 'Already subscribed to this API. Use the top-up endpoint to add more quota.',
          data: { existingSubscriptionId: result.subscription.id },
        },
        { status: 400 }
      );
    }

    // Fetch API details for response
    const api = await prisma.api.findUnique({
      where: { id: parsed.data.apiId },
      select: { quotaPackSize: true, pricingLabel: true },
    });

    const amount = api ? parseFloat((api.pricingLabel.match(/\$?([\d.]+)/) ?? ['0', '0'])[1]) : 0;

    return NextResponse.json(
      {
        success: true,
        data: {
          subscriptionId: result.subscription.id,
          apiId: parsed.data.apiId,
          status: result.subscription.status,
          quotaPackSize: result.subscription.totalQuota,
          amount,
          currency: 'USD',
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Subscribe failed';
    const status = message === 'API not available' ? 404 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
