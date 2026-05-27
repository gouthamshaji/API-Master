import prisma from '@/lib/prisma';
import type { DashboardStats, RequestLogWithDetails } from '@/types';

export class DashboardService {
  // ── Core stats + subscriptions + recent logs in one shot ──────────────────
  static async getStats(userId: string): Promise<
    DashboardStats & {
      subscriptions: {
        id: string;
        status: string;
        totalQuota: number;
        remainingQuota: number;
        originalQuota: number;
        createdAt: Date;
        api: { id: string; name: string; slug: string; endpoint: string };
      }[];
      recentLogs: RequestLogWithDetails[];
    }
  > {
    const subscriptions = await prisma.subscription.findMany({
      where: { userId, status: 'ACTIVE', deletedAt: null },
      include: { api: { select: { id: true, name: true, slug: true, endpoint: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const totalQuota     = subscriptions.reduce((s, sub) => s + sub.totalQuota,     0);
    const remainingQuota = subscriptions.reduce((s, sub) => s + sub.remainingQuota, 0);
    const usedQuota      = totalQuota - remainingQuota;

    // 30-day usage breakdown
    const logGroups = await prisma.requestLog.groupBy({
      by: ['status'],
      where: {
        userId,
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      _count: true,
      _avg: { responseTimeMs: true },
    });

    const successCount   = (logGroups.find((r) => r.status === 'SUCCESS')?._count  ?? 0) as number;
    const failedCount    = (logGroups.find((r) => r.status === 'FAILED')?._count   ?? 0) as number;
    const totalRequests  = logGroups.reduce((s, r) => s + r._count, 0);
    const avgResponseTime =
      logGroups.length > 0
        ? Math.round(logGroups.reduce((s, r) => s + (r._avg.responseTimeMs ?? 0), 0) / logGroups.length)
        : 0;

    const recentLogs = await prisma.requestLog.findMany({
      where: { userId },
      include: { api: { select: { name: true, slug: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return {
      totalQuota,
      remainingQuota,
      usedQuota,
      quotaPercentage: totalQuota > 0 ? Math.round((usedQuota / totalQuota) * 100) : 0,
      totalRequests,
      successfulRequests: successCount,
      failedRequests:     failedCount,
      avgResponseTime,
      activeSubscriptions: subscriptions.length,
      subscriptions,
      recentLogs: recentLogs as unknown as RequestLogWithDetails[],
    };
  }

  // ── Recent logs only (for live panel refreshes) ───────────────────────────
  static async getRecentLogs(userId: string, limit = 20): Promise<RequestLogWithDetails[]> {
    const logs = await prisma.requestLog.findMany({
      where: { userId },
      include: { api: { select: { name: true, slug: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return logs as unknown as RequestLogWithDetails[];
  }

  // ── Logs by subscription (for per-API drilldown) ─────────────────────────
  static async getLogsBySubscription(
    userId: string,
    subscriptionId: string,
    options?: { page?: number; limit?: number; status?: string }
  ) {
    const { page = 1, limit = 20, status } = options ?? {};
    const where = {
      userId,
      subscriptionId,
      ...(status && { status: status as never }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.requestLog.findMany({
        where,
        include: { api: { select: { name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.requestLog.count({ where }),
    ]);
    return { items: items as unknown as RequestLogWithDetails[], total, page, pageSize: limit };
  }

  // ── Paginated + filterable logs for the full logs page ───────────────────
  static async getLogs(
    userId: string,
    options?: {
      apiId?:          string;
      subscriptionId?: string;
      status?:         string;
      startDate?:      string;
      endDate?:        string;
      page?:           number;
      limit?:          number;
    }
  ) {
    const { apiId, subscriptionId, status, startDate, endDate, page = 1, limit = 50 } = options ?? {};

    const where = {
      userId,
      ...(apiId          && { apiId }),
      ...(subscriptionId && { subscriptionId }),
      ...(status         && { status: status as never }),
      ...((startDate || endDate) && {
        createdAt: {
          ...(startDate && { gte: new Date(startDate) }),
          ...(endDate   && { lte: new Date(endDate)   }),
        },
      }),
    };

    const [items, total] = await prisma.$transaction([
      prisma.requestLog.findMany({
        where,
        include: { api: { select: { name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.requestLog.count({ where }),
    ]);

    return {
      items: items as unknown as RequestLogWithDetails[],
      total,
      page,
      pageSize: limit,
      hasMore: page * limit < total,
    };
  }
}
