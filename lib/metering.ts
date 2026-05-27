import prisma from './prisma';
import { hashApiKey } from './api-key';

export interface MeteringContext {
  apiKey: string;
  endpoint: string;
  method: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface MeteringResult {
  success: boolean;
  statusCode: number;
  message: string;
  quotaConsumed: number;
  responseTimeMs: number;
  subscription?: {
    remainingQuota: number;
  };
  mockResponse?: unknown;
}

export class MeteringError extends Error {
  constructor(
    public statusCode: number,
    public quotaConsumed: number,
    message: string
  ) {
    super(message);
    this.name = 'MeteringError';
  }
}

/**
 * CRITICAL: Atomic quota decrement with Prisma transaction.
 * This is the core of APIMaster — must never fail partially.
 *
 * Request lifecycle:
 *  1. SHA-256 hash the raw API key
 *  2. Look up the key in DB (key must be active, subscription must be ACTIVE)
 *  3. Open a DB transaction:
 *       a. Re-read subscription with latest remainingQuota (prevents TOCTOU race)
 *       b. Reject immediately if quota <= 0 (never go negative)
 *       c. Atomic decrement: remainingQuota -= 1
 *       d. Stamp apiKey.lastUsedAt
 *  4. Write RequestLog + QuotaTransaction outside the transaction (best-effort)
 *  5. Return mock API response
 *
 * Error handling:
 *  - 401 → invalid/inactive key or no active subscription (quota NOT consumed)
 *  - 429 → quota exhausted (quota NOT consumed)
 *  - 500 → unexpected server error (quota NOT consumed)
 *  Failed requests are still logged (with quotaConsumed = 0).
 */
export async function processApiRequest(
  context: MeteringContext
): Promise<MeteringResult> {
  const startTime = Date.now();

  // ── Step 1: Hash and look up the API key ─────────────────────────────────────
  const keyHash = hashApiKey(context.apiKey);

  let apiKey: Awaited<ReturnType<typeof lookupApiKey>> | null = null;

  try {
    apiKey = await lookupApiKey(keyHash);
  } catch (err) {
    const responseTimeMs = Date.now() - startTime;
    if (err instanceof MeteringError) {
      return buildErrorResult(err, responseTimeMs);
    }
    return { success: false, statusCode: 500, message: 'Internal server error', quotaConsumed: 0, responseTimeMs };
  }

  const { subscription } = apiKey;

  // ── Step 2: Atomic quota check + decrement ───────────────────────────────────
  let updatedSubscription: { remainingQuota: number } | null = null;

  try {
    updatedSubscription = await prisma.$transaction(async (tx) => {
      // Re-read with fresh data inside the transaction to prevent race conditions
      const fresh = await tx.subscription.findUnique({
        where: { id: subscription.id },
        select: { id: true, remainingQuota: true, status: true },
      });

      if (!fresh || fresh.status !== 'ACTIVE') {
        throw new MeteringError(401, 0, 'Subscription is no longer active');
      }

      if (fresh.remainingQuota <= 0) {
        throw new MeteringError(
          429,
          0,
          'Quota exceeded. Please top up your subscription.'
        );
      }

      // Atomic decrement — DB constraint ensures it never goes below 0
      const updated = await tx.subscription.update({
        where: { id: subscription.id },
        data: {
          remainingQuota: { decrement: 1 },
          lastQuotaUpdateAt: new Date(),
        },
        select: { remainingQuota: true },
      });

      // Stamp the key's last-used time
      await tx.apiKey.update({
        where: { id: apiKey.id },
        data: { lastUsedAt: new Date() },
      });

      return updated;
    });
  } catch (err) {
    const responseTimeMs = Date.now() - startTime;
    if (err instanceof MeteringError) {
      // Log the failed attempt (best-effort, no quota consumed)
      await logRequest({
        userId: subscription.userId,
        subscriptionId: subscription.id,
        apiId: subscription.apiId,
        apiKeyId: apiKey.id,
        endpoint: context.endpoint,
        method: context.method,
        statusCode: err.statusCode,
        status: err.statusCode === 429 ? 'QUOTA_EXCEEDED' : err.statusCode === 401 ? 'UNAUTHORIZED' : 'FAILED',
        quotaConsumed: 0,
        responseTimeMs,
        errorMessage: err.message,
        ipAddress: context.ipAddress,
      });
      return buildErrorResult(err, responseTimeMs);
    }
    return { success: false, statusCode: 500, message: 'Internal server error', quotaConsumed: 0, responseTimeMs };
  }

  // ── Step 3: Log successful request + quota audit trail ───────────────────────
  const responseTimeMs = Date.now() - startTime;

  // These run outside the transaction — best-effort, non-blocking
  void (async () => {
    try {
      const log = await prisma.requestLog.create({
        data: {
          userId: subscription.userId,
          subscriptionId: subscription.id,
          apiId: subscription.apiId,
          apiKeyId: apiKey.id,
          endpoint: context.endpoint,
          method: context.method,
          statusCode: 200,
          status: 'SUCCESS',
          quotaConsumed: 1,
          responseTimeMs,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        },
        select: { id: true },
      });

      await prisma.quotaTransaction.create({
        data: {
          subscriptionId: subscription.id,
          type: 'DEBIT',
          amount: -1,
          balanceAfter: updatedSubscription!.remainingQuota,
          requestId: log.id,
        },
      });
    } catch {
      // Non-fatal — logging failures must not block the API response
    }
  })();

  return {
    success: true,
    statusCode: 200,
    message: 'Success',
    quotaConsumed: 1,
    responseTimeMs,
    subscription: { remainingQuota: updatedSubscription.remainingQuota },
    mockResponse: subscription.api.mockResponse,
  };
}

/**
 * Playground variant: authenticate via key ID + session userId instead of
 * requiring the raw API key (which is only shown once at generation time).
 *
 * Looks up the key by ID, verifies ownership, then runs the same atomic
 * metering pipeline as processApiRequest.
 */
export async function processApiRequestByKeyId(
  keyId: string,
  userId: string,
  context: Omit<MeteringContext, 'apiKey'>
): Promise<MeteringResult> {
  const startTime = Date.now();

  // Look up key by ID — ownership check baked in
  const apiKey = await prisma.apiKey.findFirst({
    where: {
      id: keyId,
      isActive: true,
      deletedAt: null,
      subscription: {
        userId,       // ownership guard
        status: 'ACTIVE',
        deletedAt: null,
      },
    },
    include: {
      subscription: {
        include: {
          api: {
            select: { id: true, name: true, slug: true, endpoint: true, mockResponse: true },
          },
        },
      },
    },
  });

  if (!apiKey?.subscription) {
    return {
      success: false,
      statusCode: 401,
      message: 'API key not found or subscription inactive',
      quotaConsumed: 0,
      responseTimeMs: Date.now() - startTime,
    };
  }

  const { subscription } = apiKey;

  // Reuse the same atomic transaction logic
  let updatedSubscription: { remainingQuota: number } | null = null;

  try {
    updatedSubscription = await prisma.$transaction(async (tx) => {
      const fresh = await tx.subscription.findUnique({
        where: { id: subscription.id },
        select: { id: true, remainingQuota: true, status: true },
      });

      if (!fresh || fresh.status !== 'ACTIVE') {
        throw new MeteringError(401, 0, 'Subscription is no longer active');
      }
      if (fresh.remainingQuota <= 0) {
        throw new MeteringError(429, 0, 'Quota exceeded. Please top up your subscription.');
      }

      const updated = await tx.subscription.update({
        where: { id: subscription.id },
        data: { remainingQuota: { decrement: 1 }, lastQuotaUpdateAt: new Date() },
        select: { remainingQuota: true },
      });

      await tx.apiKey.update({
        where: { id: apiKey.id },
        data: { lastUsedAt: new Date() },
      });

      return updated;
    });
  } catch (err) {
    const responseTimeMs = Date.now() - startTime;
    if (err instanceof MeteringError) {
      await logRequest({
        userId: subscription.userId,
        subscriptionId: subscription.id,
        apiId: subscription.apiId,
        apiKeyId: apiKey.id,
        endpoint: context.endpoint,
        method: context.method,
        statusCode: err.statusCode,
        status: err.statusCode === 429 ? 'QUOTA_EXCEEDED' : 'UNAUTHORIZED',
        quotaConsumed: 0,
        responseTimeMs,
        errorMessage: err.message,
        ipAddress: context.ipAddress,
      });
      return buildErrorResult(err, responseTimeMs);
    }
    return { success: false, statusCode: 500, message: 'Internal server error', quotaConsumed: 0, responseTimeMs };
  }

  const responseTimeMs = Date.now() - startTime;

  void (async () => {
    try {
      const log = await prisma.requestLog.create({
        data: {
          userId: subscription.userId,
          subscriptionId: subscription.id,
          apiId: subscription.apiId,
          apiKeyId: apiKey.id,
          endpoint: context.endpoint,
          method: context.method,
          statusCode: 200,
          status: 'SUCCESS',
          quotaConsumed: 1,
          responseTimeMs,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        },
        select: { id: true },
      });
      await prisma.quotaTransaction.create({
        data: {
          subscriptionId: subscription.id,
          type: 'DEBIT',
          amount: -1,
          balanceAfter: updatedSubscription!.remainingQuota,
          requestId: log.id,
        },
      });
    } catch { /* non-fatal */ }
  })();

  return {
    success: true,
    statusCode: 200,
    message: 'Success',
    quotaConsumed: 1,
    responseTimeMs,
    subscription: { remainingQuota: updatedSubscription!.remainingQuota },
    mockResponse: subscription.api.mockResponse,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Look up an API key and its ACTIVE subscription.
 * Relation filtering is done in the top-level `where` (correct Prisma pattern
 * for to-one relations — NOT inside `include`).
 */
async function lookupApiKey(keyHash: string) {
  const apiKey = await prisma.apiKey.findFirst({
    where: {
      keyHash,
      isActive: true,
      deletedAt: null,
      // Filter the to-one relation via top-level where — required by Prisma
      subscription: {
        status: 'ACTIVE',
        deletedAt: null,
      },
    },
    include: {
      subscription: {
        include: {
          api: {
            select: {
              id: true,
              name: true,
              slug: true,
              endpoint: true,
              mockResponse: true,
            },
          },
        },
      },
    },
  });

  if (!apiKey || !apiKey.subscription) {
    throw new MeteringError(401, 0, 'Invalid or inactive API key');
  }

  return apiKey as typeof apiKey & {
    subscription: NonNullable<typeof apiKey.subscription>;
  };
}

/** Write a request log entry — fire-and-forget, never throws. */
async function logRequest(data: {
  userId: string;
  subscriptionId: string;
  apiId: string;
  apiKeyId: string;
  endpoint: string;
  method: string;
  statusCode: number;
  status: 'SUCCESS' | 'FAILED' | 'UNAUTHORIZED' | 'QUOTA_EXCEEDED' | 'RATE_LIMITED';
  quotaConsumed: number;
  responseTimeMs: number;
  errorMessage?: string;
  ipAddress?: string;
}) {
  try {
    await prisma.requestLog.create({ data });
  } catch {
    // Non-fatal
  }
}

function buildErrorResult(
  err: MeteringError,
  responseTimeMs: number
): MeteringResult {
  return {
    success: false,
    statusCode: err.statusCode,
    message: err.message,
    quotaConsumed: err.quotaConsumed,
    responseTimeMs,
  };
}
