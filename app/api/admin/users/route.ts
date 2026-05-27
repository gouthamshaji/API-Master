import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

/**
 * GET /api/admin/users
 * Lists all registered users with their subscription + call stats.
 * Query params: search, page, limit
 */
export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;

  const { searchParams } = request.nextUrl;
  const search = searchParams.get('search') ?? '';
  const page   = Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10));
  const limit  = Math.min(100, parseInt(searchParams.get('limit') ?? '30', 10));

  const where = {
    role: 'USER' as never,
    isActive: true,
    ...(search && {
      OR: [
        { email: { contains: search, mode: 'insensitive' as never } },
        { name:  { contains: search, mode: 'insensitive' as never } },
      ],
    }),
  };

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  try {
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id:          true,
          name:        true,
          email:       true,
          isActive:    true,
          createdAt:   true,
          lastLoginAt: true,
          _count: {
            select: {
              subscriptions: { where: { status: 'ACTIVE', deletedAt: null } },
              requestLogs:   { where: { createdAt: { gte: thirtyDaysAgo } } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: { items: users, total, page, pageSize: limit, hasMore: page * limit < total },
    });
  } catch (e) {
    console.error('[admin/users] query error:', e);
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : 'Failed to fetch users' },
      { status: 500 }
    );
  }
}
