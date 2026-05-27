import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const category = searchParams.get('category') ?? undefined;
    const search   = searchParams.get('search') ?? undefined;
    const page     = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit    = Math.min(100, parseInt(searchParams.get('limit') ?? '20', 10));
    const sort     = searchParams.get('sort') ?? 'newest';

    // Optional auth — used to flag isSubscribed
    const user = getAuthUser(request);

    const where = {
      status: 'PUBLISHED' as const,
      deletedAt: null,
      ...(category && { category: { slug: category } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { description: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy = (() => {
      switch (sort) {
        case 'popular':   return { subscriptions: { _count: 'desc' as const } };
        case 'price_asc': return { pricingLabel: 'asc' as const };
        case 'price_desc':return { pricingLabel: 'desc' as const };
        default:          return { createdAt: 'desc' as const };
      }
    })();

    const [apis, total] = await Promise.all([
      prisma.api.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, slug: true, icon: true } },
          _count: { select: { subscriptions: { where: { status: 'ACTIVE', deletedAt: null } } } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.api.count({ where }),
    ]);

    // Batch-check subscription status if authenticated
    let subscribedApiIds = new Set<string>();
    if (user) {
      const subs = await prisma.subscription.findMany({
        where: {
          userId: user.userId,
          apiId: { in: apis.map((a) => a.id) },
          status: 'ACTIVE',
          deletedAt: null,
        },
        select: { apiId: true },
      });
      subscribedApiIds = new Set(subs.map((s) => s.apiId));
    }

    const items = apis.map((api) => ({
      id: api.id,
      name: api.name,
      slug: api.slug,
      description: api.description,
      category: api.category,
      quotaPackSize: api.quotaPackSize,
      pricingLabel: api.pricingLabel,
      status: api.status,
      version: api.version,
      subscriberCount: api._count.subscriptions,
      isSubscribed: user ? subscribedApiIds.has(api.id) : undefined,
    }));

    return NextResponse.json({
      success: true,
      data: {
        items,
        total,
        page,
        pageSize: limit,
        hasMore: page * limit < total,
      },
    });
  } catch (error) {
    console.error('[GET /api/marketplace/apis]', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch APIs' },
      { status: 500 }
    );
  }
}
