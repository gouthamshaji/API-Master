import prisma from '@/lib/prisma';
import { canDeleteApi } from '@/lib/api-constraints';

// ── Platform Stats ─────────────────────────────────────────────────────────

export class AdminService {
  static async getPlatformStats() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalApis,
      totalUsers,
      totalActiveSubscriptions,
      logGroups,
      todayLogCount,
      revenue,
      recentActions,
      topApis,
      topUserGroups,
    ] = await Promise.all([
      prisma.api.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { isActive: true, role: 'USER' } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.requestLog.groupBy({
        by: ['status'],
        where: { createdAt: { gte: thirtyDaysAgo } },
        _count: true,
      }),
      prisma.requestLog.count({
        where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
      }),
      prisma.payment.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { amount: true },
      }),
      prisma.adminAction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.api.findMany({
        where: { deletedAt: null },
        include: {
          category: { select: { name: true } },
          _count: {
            select: {
              subscriptions: { where: { status: 'ACTIVE', deletedAt: null } },
              requestLogs:   { where: { createdAt: { gte: thirtyDaysAgo } } },
            },
          },
        },
        orderBy: [
          { requestLogs: { _count: 'desc' } },
          { createdAt: 'desc' },
        ],
        take: 10,
      }),
      prisma.requestLog.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: thirtyDaysAgo } },
        _count: true,
        orderBy: { _count: { userId: 'desc' } },
        take: 5,
      }),
    ]);

    const totalCalls   = logGroups.reduce((s, r) => s + r._count, 0);
    const successCount = logGroups.find((r) => r.status === 'SUCCESS')?._count ?? 0;

    // Enrich top users with names
    const topUserIds = topUserGroups.map((g) => g.userId);
    const topUserRecords = await prisma.user.findMany({
      where: { id: { in: topUserIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = Object.fromEntries(topUserRecords.map((u) => [u.id, u]));

    return {
      totalApis,
      totalUsers,
      totalActiveSubscriptions,
      totalCalls30d:    totalCalls,
      totalCallsToday:  todayLogCount,
      successRate30d:   totalCalls > 0 ? Math.round((successCount / totalCalls) * 100) : 100,
      totalRevenue:     Number(revenue._sum.amount ?? 0),
      recentActions,
      topUsers: topUserGroups.map((g) => ({
        userId:    g.userId,
        name:      userMap[g.userId]?.name  ?? 'Unknown',
        email:     userMap[g.userId]?.email ?? '',
        callCount: g._count,
      })),
      topApis: topApis.map((a) => ({
        id:              a.id,
        name:            a.name,
        slug:            a.slug,
        status:          a.status,
        category:        a.category?.name ?? null,
        pricingLabel:    a.pricingLabel,
        subscriberCount: a._count.subscriptions,
        callCount30d:    a._count.requestLogs,
      })),
    };
  }

  // ── API Management ─────────────────────────────────────────────────────────

  static async getAllApis() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return prisma.api.findMany({
      where: { deletedAt: null },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: {
            subscriptions: { where: { status: 'ACTIVE', deletedAt: null } },
            requestLogs:   { where: { createdAt: { gte: thirtyDaysAgo } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async createApi(
    data: {
      name: string; slug: string; description: string; categoryId: string;
      endpoint: string; method?: string; version?: string; pricingLabel: string;
      quotaPackSize: number; mockResponse: unknown; status?: string;
    },
    adminId: string
  ) {
    const api = await prisma.api.create({
      data: {
        name:         data.name,
        slug:         data.slug,
        description:  data.description,
        categoryId:   data.categoryId,
        endpoint:     data.endpoint,
        method:       data.method ?? 'GET',
        version:      data.version ?? '1.0.0',
        pricingLabel: data.pricingLabel,
        quotaPackSize: data.quotaPackSize,
        mockResponse:  data.mockResponse as object,
        status:       (data.status ?? 'DRAFT') as never,
        ...(data.status === 'PUBLISHED' && { publishedAt: new Date() }),
      },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'CREATE', targetType: 'API', targetId: api.id,
        reason: `Created API: ${api.name}`,
      },
    });
    return api;
  }

  static async updateApi(
    id: string,
    data: Partial<{
      name: string; slug: string; description: string; categoryId: string;
      endpoint: string; method: string; version: string; pricingLabel: string;
      quotaPackSize: number; mockResponse: unknown; status: string;
    }>,
    adminId: string
  ) {
    const { mockResponse, status, ...rest } = data;
    const api = await prisma.api.update({
      where: { id },
      data: {
        ...rest,
        ...(mockResponse !== undefined && { mockResponse: mockResponse as object }),
        ...(status && { status: status as never }),
        ...(status === 'PUBLISHED'
          ? { publishedAt: new Date() }
          : status !== undefined
          ? { publishedAt: null }
          : {}),
      },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'UPDATE', targetType: 'API', targetId: id,
        changes: data as object,
        reason: `Updated API: ${api.name}`,
      },
    });
    return api;
  }

  static async deleteApi(id: string, adminId: string) {
    const deletable = await canDeleteApi(id);
    if (!deletable) {
      const count = await prisma.subscription.count({
        where: { apiId: id, status: 'ACTIVE', deletedAt: null },
      });
      throw Object.assign(new Error(`Cannot delete: ${count} active subscriber(s). Archive instead.`), { code: 'HAS_SUBSCRIBERS', count });
    }

    const api = await prisma.api.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' as never },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'DELETE', targetType: 'API', targetId: id,
        reason: `Deleted API: ${api.name}`,
      },
    });
    return api;
  }

  static async publishApi(id: string, publish: boolean, adminId: string) {
    const api = await prisma.api.update({
      where: { id },
      data: {
        status:      (publish ? 'PUBLISHED' : 'DRAFT') as never,
        publishedAt: publish ? new Date() : null,
      },
    });

    await prisma.adminAction.create({
      data: {
        adminId,
        action: (publish ? 'PUBLISH' : 'UNPUBLISH') as never,
        targetType: 'API', targetId: id,
        reason: `${publish ? 'Published' : 'Unpublished'} API: ${api.name}`,
      },
    });
    return api;
  }

  // ── Subscriber Management ──────────────────────────────────────────────────

  static async getAllSubscribers(options?: {
    apiId?: string; status?: string; page?: number; limit?: number;
  }) {
    const { apiId, status, page = 1, limit = 30 } = options ?? {};
    const where = {
      deletedAt: null as null,
      ...(apiId  && { apiId }),
      ...(status && { status: status as never }),
    };

    const [items, total] = await prisma.$transaction([
      prisma.subscription.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          api:  { select: { id: true, name: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.subscription.count({ where }),
    ]);

    return { items, total, page, pageSize: limit, hasMore: page * limit < total };
  }

  static async adjustQuota(
    subscriptionId: string,
    type:   'ADD' | 'REMOVE' | 'SET' | 'RESET',
    amount: number | undefined,
    reason: string,
    adminId: string
  ) {
    const sub = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { id: true, remainingQuota: true, totalQuota: true, originalQuota: true, api: { select: { name: true } } },
    });
    if (!sub) throw new Error('Subscription not found');

    let newRemaining: number;
    let newTotal:     number;

    switch (type) {
      case 'ADD':
        newRemaining = sub.remainingQuota + (amount ?? 0);
        newTotal     = sub.totalQuota     + (amount ?? 0);
        break;
      case 'REMOVE':
        newRemaining = Math.max(0, sub.remainingQuota - (amount ?? 0));
        newTotal     = Math.max(newRemaining, sub.totalQuota - (amount ?? 0));
        break;
      case 'SET':
        newRemaining = amount ?? 0;
        newTotal     = Math.max(sub.totalQuota, amount ?? 0);
        break;
      case 'RESET':
        newRemaining = sub.originalQuota;
        newTotal     = sub.originalQuota;
        break;
      default:
        throw new Error('Invalid adjustment type');
    }

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        remainingQuota:    newRemaining,
        totalQuota:        newTotal,
        lastQuotaUpdateAt: new Date(),
      },
    });

    await prisma.quotaTransaction.create({
      data: {
        subscriptionId,
        type:        'ADJUSTMENT',
        amount:      newRemaining - sub.remainingQuota,
        balanceAfter: newRemaining,
        reason,
      },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'QUOTA_ADJUST', targetType: 'SUBSCRIPTION', targetId: subscriptionId,
        changes: { type, amount, before: sub.remainingQuota, after: newRemaining } as object,
        reason,
      },
    });

    return { ...updated, previousRemaining: sub.remainingQuota };
  }

  // ── Extended API + Subscriber helpers ─────────────────────────────────────

  static async getApiById(id: string) {
    return prisma.api.findUnique({
      where: { id, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: {
            subscriptions: { where: { status: 'ACTIVE', deletedAt: null } },
            requestLogs:   { where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
          },
        },
      },
    });
  }

  static async archiveApiById(id: string, adminId: string) {
    const api = await prisma.api.update({
      where: { id },
      data: { status: 'ARCHIVED' as never },
    });
    await prisma.adminAction.create({
      data: {
        adminId, action: 'UPDATE', targetType: 'API', targetId: id,
        reason: `Archived API: ${api.name} (has active subscribers)`,
      },
    });
    return api;
  }

  static async getSubscriberDetails(subscriptionId: string) {
    return prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: {
        user: { select: { id: true, name: true, email: true, createdAt: true } },
        api:  { select: { id: true, name: true, slug: true, pricingLabel: true } },
        apiKeys: {
          where: { isActive: true, deletedAt: null },
          select: { id: true, name: true, keyPrefix: true, keyLastFour: true, lastUsedAt: true },
        },
      },
    });
  }

  static async suspendSubscription(subscriptionId: string, adminId: string) {
    const sub = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { id: true, status: true, userId: true, apiId: true, api: { select: { name: true } } },
    });
    if (!sub) throw new Error('Subscription not found');
    if (sub.status === 'SUSPENDED') throw new Error('Subscription is already suspended');

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'SUSPENDED' as never },
    });

    // Deactivate all API keys for this subscription
    await prisma.apiKey.updateMany({
      where: { subscriptionId, isActive: true, deletedAt: null },
      data: { isActive: false },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'UPDATE', targetType: 'SUBSCRIPTION', targetId: subscriptionId,
        reason: `Suspended subscription for ${sub.api?.name ?? sub.apiId}`,
      },
    });

    return updated;
  }

  static async reactivateSubscription(subscriptionId: string, adminId: string) {
    const sub = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { id: true, status: true, api: { select: { name: true } } },
    });
    if (!sub) throw new Error('Subscription not found');
    if (sub.status !== 'SUSPENDED') throw new Error('Subscription is not suspended');

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { status: 'ACTIVE' as never },
    });

    // Re-enable API keys that were deactivated on suspend
    await prisma.apiKey.updateMany({
      where: { subscriptionId, deletedAt: null },
      data: { isActive: true },
    });

    await prisma.adminAction.create({
      data: {
        adminId, action: 'UPDATE', targetType: 'SUBSCRIPTION', targetId: subscriptionId,
        reason: `Reactivated subscription for ${sub.api?.name ?? subscriptionId}`,
      },
    });

    return updated;
  }

  // ── API Analytics ──────────────────────────────────────────────────────────

  static async getApiAnalytics(apiId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo  = new Date(Date.now() - 7  * 24 * 60 * 60 * 1000);

    const [api, statusGroups, dailyRaw, topUserGroups] = await Promise.all([
      prisma.api.findUnique({
        where: { id: apiId },
        include: {
          category: { select: { name: true } },
          _count: { select: { subscriptions: { where: { status: 'ACTIVE', deletedAt: null } } } },
        },
      }),
      prisma.requestLog.groupBy({
        by: ['status'],
        where: { apiId, createdAt: { gte: thirtyDaysAgo } },
        _count: true,
        _avg:   { responseTimeMs: true },
      }),
      prisma.requestLog.findMany({
        where: { apiId, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true, status: true },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.requestLog.groupBy({
        by: ['userId'],
        where: { apiId, createdAt: { gte: thirtyDaysAgo } },
        _count: true,
        orderBy: { _count: { userId: 'desc' } },
        take: 5,
      }),
    ]);

    if (!api) throw new Error('API not found');

    // Build 7-day daily volume map
    const dailyMap: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      dailyMap[d.toISOString().slice(0, 10)] = 0;
    }
    for (const log of dailyRaw) {
      const day = new Date(log.createdAt).toISOString().slice(0, 10);
      if (day in dailyMap) dailyMap[day]++;
    }

    const totalCalls    = statusGroups.reduce((s, r) => s + r._count, 0);
    const successCount  = statusGroups.find((r) => r.status === 'SUCCESS')?._count  ?? 0;
    const avgResponseMs = statusGroups.length > 0
      ? Math.round(statusGroups.reduce((s, r) => s + (r._avg.responseTimeMs ?? 0), 0) / statusGroups.length)
      : 0;

    // Enrich top users with names
    const userIds = topUserGroups.map((g) => g.userId);
    const users   = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

    const topSubscribers = topUserGroups.map((g) => ({
      userId:    g.userId,
      name:      userMap[g.userId]?.name  ?? 'Unknown',
      email:     userMap[g.userId]?.email ?? '',
      callCount: g._count,
    }));

    return {
      api: {
        id:              api.id,
        name:            api.name,
        status:          api.status,
        category:        api.category?.name ?? null,
        activeSubscribers: api._count.subscriptions,
      },
      totalCalls,
      successRate: totalCalls > 0 ? Math.round((successCount / totalCalls) * 100) : 100,
      avgResponseMs,
      statusBreakdown: statusGroups.map((r) => ({ status: r.status, count: r._count })),
      dailyVolume: Object.entries(dailyMap).map(([date, count]) => ({ date, count })),
      topSubscribers,
    };
  }
}
