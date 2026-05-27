import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

/**
 * GET /api/admin/logs
 * Returns system-wide request logs across all users and APIs.
 * Query params: apiId, userId, status, startDate, endDate, page, limit
 */
export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;

  const { searchParams } = request.nextUrl;
  const apiId     = searchParams.get('apiId')     ?? undefined;
  const userId    = searchParams.get('userId')    ?? undefined;
  const status    = searchParams.get('status')    ?? undefined;
  const startDate = searchParams.get('startDate') ?? undefined;
  const endDate   = searchParams.get('endDate')   ?? undefined;
  const page      = Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10));
  const limit     = Math.min(200, parseInt(searchParams.get('limit') ?? '50', 10));

  const where = {
    ...(apiId  && { apiId }),
    ...(userId && { userId }),
    ...(status && { status: status as never }),
    ...(startDate || endDate ? {
      createdAt: {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate   && { lte: new Date(endDate) }),
      },
    } : {}),
  };

  try {
    const [logs, total] = await Promise.all([
      prisma.requestLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          api:  { select: { id: true, name: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.requestLog.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: { items: logs, total, page, pageSize: limit, hasMore: page * limit < total },
    });
  } catch (e) {
    console.error('[admin/logs] query error:', e);
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : 'Failed to fetch logs' },
      { status: 500 }
    );
  }
}
