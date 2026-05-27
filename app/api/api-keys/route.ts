import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const keys = await prisma.apiKey.findMany({
      where: { userId: auth.user.userId, deletedAt: null },
      include: {
        subscription: {
          include: {
            api: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = keys.map((k) => ({
      id:             k.id,
      name:           k.name,
      keyPrefix:      k.keyPrefix,
      keyLastFour:    k.keyLastFour,
      isActive:       k.isActive,
      lastUsedAt:     k.lastUsedAt,
      createdAt:      k.createdAt,
      revokedAt:      k.revokedAt,
      subscriptionId: k.subscriptionId,
      api: {
        id:   k.subscription.api.id,
        name: k.subscription.api.name,
        slug: k.subscription.api.slug,
      },
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[GET /api/api-keys]', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch API keys' }, { status: 500 });
  }
}
