import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const user = getAuthUser(request);

    const api = await prisma.api.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      include: {
        category: { select: { name: true, slug: true, icon: true } },
        _count: {
          select: { subscriptions: { where: { status: 'ACTIVE', deletedAt: null } } },
        },
      },
    });

    if (!api) {
      return NextResponse.json(
        { success: false, error: 'API not found' },
        { status: 404 }
      );
    }

    let isSubscribed = false;
    if (user) {
      const sub = await prisma.subscription.findFirst({
        where: { userId: user.userId, apiId: api.id, status: 'ACTIVE', deletedAt: null },
      });
      isSubscribed = !!sub;
    }

    return NextResponse.json({
      success: true,
      data: {
        id: api.id,
        name: api.name,
        slug: api.slug,
        description: api.description,
        category: api.category,
        endpoint: api.endpoint,
        version: api.version,
        quotaPackSize: api.quotaPackSize,
        pricingLabel: api.pricingLabel,
        mockResponse: api.mockResponse,
        publishedAt: api.publishedAt,
        status: api.status,
        subscriberCount: api._count.subscriptions,
        isSubscribed: user ? isSubscribed : undefined,
      },
    });
  } catch (error) {
    console.error('[GET /api/marketplace/apis/[slug]]', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch API details' },
      { status: 500 }
    );
  }
}
