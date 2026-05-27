import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { generateApiKey } from '@/lib/api-key';
import prisma from '@/lib/prisma';

const schema = z.object({
  name:           z.string().min(1).max(64).trim(),
  subscriptionId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const { name, subscriptionId } = parsed.data;

  try {
    // Verify the subscription belongs to this user and is active
    const subscription = await prisma.subscription.findFirst({
      where: { id: subscriptionId, userId: auth.user.userId, status: 'ACTIVE', deletedAt: null },
    });
    if (!subscription) {
      return NextResponse.json(
        { success: false, error: 'Subscription not found or not active' },
        { status: 404 }
      );
    }

    // Check for existing active key with the same name under this subscription
    const existing = await prisma.apiKey.findFirst({
      where: { subscriptionId, name, userId: auth.user.userId, isActive: true, deletedAt: null },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'An active key with that name already exists for this subscription' },
        { status: 409 }
      );
    }

    const { raw, prefix, hash, lastFour } = generateApiKey();

    const apiKey = await prisma.apiKey.create({
      data: {
        keyPrefix:   prefix,
        keyHash:     hash,
        keyLastFour: lastFour,
        name,
        userId:         auth.user.userId,
        subscriptionId: subscription.id,
        isActive:       true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id:             apiKey.id,
        name:           apiKey.name,
        // rawKey is returned ONCE — never stored, never returned again
        rawKey:         raw,
        keyPrefix:      apiKey.keyPrefix,
        keyLastFour:    apiKey.keyLastFour,
        isActive:       apiKey.isActive,
        createdAt:      apiKey.createdAt,
        subscriptionId: apiKey.subscriptionId,
      },
      message: 'API key generated. Copy it now — it will not be shown again.',
    }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/api-keys/generate]', error);
    return NextResponse.json({ success: false, error: 'Failed to generate API key' }, { status: 500 });
  }
}
