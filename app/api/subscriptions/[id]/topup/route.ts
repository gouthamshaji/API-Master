import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { SubscriptionService } from '@/services/subscription.service';

const schema = z.object({
  amount: z.number().int().positive('Amount must be a positive integer'),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    // Read previous quota before top-up
    const before = await SubscriptionService.getSubscriptionById(id, auth.user.userId);
    if (!before) {
      return NextResponse.json(
        { success: false, error: 'Subscription not found' },
        { status: 404 }
      );
    }
    const previousQuota = before.remainingQuota;

    const updated = await SubscriptionService.topUpSubscription(
      id,
      auth.user.userId,
      parsed.data.amount
    );

    return NextResponse.json({
      success: true,
      data: {
        subscriptionId: id,
        previousQuota,
        addedQuota: parsed.data.amount,
        newQuota: updated.remainingQuota,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Top-up failed';
    return NextResponse.json(
      { success: false, error: message },
      { status: message === 'Active subscription not found' ? 404 : 500 }
    );
  }
}
