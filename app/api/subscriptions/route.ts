import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { SubscriptionService } from '@/services/subscription.service';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const subscriptions = await SubscriptionService.getUserSubscriptions(auth.user.userId);
    return NextResponse.json({ success: true, data: subscriptions });
  } catch (error) {
    console.error('[GET /api/subscriptions]', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch subscriptions' },
      { status: 500 }
    );
  }
}
