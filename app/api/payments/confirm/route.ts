import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { PaymentService } from '@/services/payment.service';

const schema = z.object({
  subscriptionId: z.string().min(1, 'subscriptionId is required'),
  paymentMethod: z.enum(['CREDIT_CARD', 'PAYPAL', 'CRYPTO']),
  cardDetails: z
    .object({
      number:  z.string(),
      expiry:  z.string(),
      cvv:     z.string(),
      name:    z.string(),
    })
    .optional(),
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

    const payment = await PaymentService.createPayment(auth.user.userId, {
      subscriptionId: parsed.data.subscriptionId,
      amount: 0, // extracted from subscription's API pricingLabel inside service
      paymentMethod: parsed.data.paymentMethod,
      cardDetails: parsed.data.cardDetails,
    });

    return NextResponse.json({
      success: true,
      data: {
        paymentId:      payment.id,
        orderNumber:    payment.orderNumber,
        subscriptionId: parsed.data.subscriptionId,
        amount:         payment.amount,
        currency:       payment.currency,
        status:         payment.status,
        completedAt:    payment.completedAt,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Payment failed';
    return NextResponse.json(
      { success: false, error: message },
      { status: message === 'Subscription not found' ? 404 : 500 }
    );
  }
}
