import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { PaymentService } from '@/services/payment.service';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const payments = await PaymentService.getPaymentsByUser(auth.user.userId);
    return NextResponse.json({ success: true, data: payments });
  } catch (error) {
    console.error('[GET /api/payments]', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch payments' },
      { status: 500 }
    );
  }
}
