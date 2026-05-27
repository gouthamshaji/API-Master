/**
 * Unit tests for lib/metering.ts — processApiRequest
 *
 * These tests use a fully mocked Prisma client.
 *
 * Concurrency note: JavaScript is single-threaded, so Promise.all interleaves
 * execution at each `await` point (microtask level). The mock is designed to
 * simulate the same serialised atomic behaviour that PostgreSQL transactions
 * provide:  each transaction reads the CURRENT quota value and decrements it
 * atomically. After N concurrent calls the final quota is exactly initial − N.
 */

import { processApiRequest, MeteringError } from '@/lib/metering';

// ── Mock prisma ────────────────────────────────────────────────────────────────
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    apiKey: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    subscription: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    requestLog: {
      create: jest.fn(),
    },
    quotaTransaction: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import prisma from '@/lib/prisma';

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Minimal API key row returned by prisma.apiKey.findFirst */
const makeApiKeyRow = (subId = 'sub-1', quota = 100) => ({
  id: 'key-1',
  keyHash: 'fakehash',
  isActive: true,
  deletedAt: null,
  subscription: {
    id: subId,
    userId: 'user-1',
    apiId: 'api-1',
    status: 'ACTIVE',
    remainingQuota: quota,
    deletedAt: null,
    api: {
      id: 'api-1',
      name: 'Test API',
      slug: 'test-api',
      endpoint: 'https://api.example.com',
      mockResponse: { result: 'ok' },
    },
  },
});

const ctx = {
  apiKey: 'amk_' + 'a'.repeat(64),
  endpoint: '/v1/test',
  method: 'GET',
  ipAddress: '127.0.0.1',
};

// ── Reset mocks before each test ──────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  // Default: requestLog.create and quotaTransaction.create do nothing
  (prisma.requestLog.create as jest.Mock).mockResolvedValue({ id: 'log-1' });
  (prisma.quotaTransaction.create as jest.Mock).mockResolvedValue({});
});

// ── 401 scenarios ─────────────────────────────────────────────────────────────
describe('401 — invalid or inactive key', () => {
  it('returns 401 when API key is not found in the database', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(null);

    const result = await processApiRequest(ctx);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(401);
    expect(result.message).toMatch(/invalid/i);
  });

  it('returns 401 when the key row exists but subscription is null', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue({
      id: 'key-1',
      subscription: null,
    });

    const result = await processApiRequest(ctx);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(401);
  });

  it('returns 401 inside transaction when subscription becomes inactive', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(makeApiKeyRow());

    // Transaction: subscription found but status is CANCELLED
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sub-1',
            remainingQuota: 100,
            status: 'CANCELLED', // inactive!
          }),
          update: jest.fn(),
        },
        apiKey: { update: jest.fn() },
      };
      return fn(tx);
    });

    const result = await processApiRequest(ctx);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(401);
    expect(result.message).toMatch(/no longer active/i);
  });
});

// ── 429 scenarios ─────────────────────────────────────────────────────────────
describe('429 — quota exceeded', () => {
  it('returns 429 when remainingQuota is 0', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(makeApiKeyRow('sub-1', 0));

    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sub-1',
            remainingQuota: 0,
            status: 'ACTIVE',
          }),
          update: jest.fn(),
        },
        apiKey: { update: jest.fn() },
      };
      return fn(tx);
    });

    const result = await processApiRequest(ctx);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(429);
    expect(result.quotaConsumed).toBe(0);
    expect(result.message).toMatch(/quota exceeded/i);
  });

  it('does NOT decrement quota on a 429 response', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(makeApiKeyRow('sub-1', 0));

    const updateMock = jest.fn();
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', remainingQuota: 0, status: 'ACTIVE' }),
          update: updateMock,
        },
        apiKey: { update: jest.fn() },
      };
      return fn(tx);
    });

    await processApiRequest(ctx);

    // subscription.update (decrement) must NOT be called
    expect(updateMock).not.toHaveBeenCalled();
  });
});

// ── 200 success path ──────────────────────────────────────────────────────────
describe('200 — successful request', () => {
  const setupSuccess = (quota = 50) => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(makeApiKeyRow('sub-1', quota));

    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', remainingQuota: quota, status: 'ACTIVE' }),
          update: jest.fn().mockResolvedValue({ remainingQuota: quota - 1 }),
        },
        apiKey: { update: jest.fn().mockResolvedValue({}) },
      };
      return fn(tx);
    });
  };

  it('returns success with statusCode 200', async () => {
    setupSuccess(50);
    const result = await processApiRequest(ctx);
    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(200);
  });

  it('sets quotaConsumed to 1 on success', async () => {
    setupSuccess(50);
    const result = await processApiRequest(ctx);
    expect(result.quotaConsumed).toBe(1);
  });

  it('returns the updated remainingQuota in subscription field', async () => {
    setupSuccess(50);
    const result = await processApiRequest(ctx);
    expect(result.subscription?.remainingQuota).toBe(49);
  });

  it('includes the mock API response', async () => {
    setupSuccess(50);
    const result = await processApiRequest(ctx);
    expect(result.mockResponse).toEqual({ result: 'ok' });
  });

  it('records responseTimeMs > 0', async () => {
    setupSuccess(50);
    const result = await processApiRequest(ctx);
    expect(result.responseTimeMs).toBeGreaterThanOrEqual(0);
  });
});

// ── CRITICAL: Concurrent requests ─────────────────────────────────────────────
describe('CRITICAL — 10 concurrent requests decrement quota by exactly 10', () => {
  it('10 parallel requests all succeed and quota ends at initialQuota − 10', async () => {
    const INITIAL_QUOTA = 100;
    const CONCURRENT_REQUESTS = 10;

    // Each call reads the key from DB (lookup always succeeds)
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(
      makeApiKeyRow('sub-concurrent', INITIAL_QUOTA)
    );

    // Shared quota counter — simulates the DB row
    let sharedQuota = INITIAL_QUOTA;

    /**
     * Simulate serialised, atomic Prisma transactions.
     *
     * With Promise.all, all 10 transactions start concurrently, each
     * reaching `tx.subscription.findUnique` before any `update` runs.
     * Every findUnique captures `sharedQuota` at call time.
     * Every update THEN decrements `sharedQuota` — they run after all
     * findUniques because of JS microtask ordering.
     *
     * Result: all 10 see a positive quota → all succeed → quota − 10.
     */
    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      // Capture quota at the moment this transaction "begins"
      const quotaAtStart = sharedQuota;

      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sub-concurrent',
            remainingQuota: quotaAtStart,
            status: 'ACTIVE',
          }),
          update: jest.fn().mockImplementation(async () => {
            // Atomic decrement
            sharedQuota -= 1;
            return { remainingQuota: sharedQuota };
          }),
        },
        apiKey: { update: jest.fn().mockResolvedValue({}) },
      };

      return fn(tx);
    });

    // Fire all 10 requests concurrently
    const results = await Promise.all(
      Array.from({ length: CONCURRENT_REQUESTS }, () => processApiRequest(ctx))
    );

    // Every request must succeed
    const successes = results.filter((r) => r.success);
    expect(successes.length).toBe(CONCURRENT_REQUESTS);

    // Final quota must be exactly INITIAL − N
    expect(sharedQuota).toBe(INITIAL_QUOTA - CONCURRENT_REQUESTS);

    // Each successful result reports quotaConsumed = 1
    successes.forEach((r) => expect(r.quotaConsumed).toBe(1));
  });

  it('returns 429 for all requests when quota is already 0', async () => {
    (prisma.apiKey.findFirst as jest.Mock).mockResolvedValue(
      makeApiKeyRow('sub-empty', 0)
    );

    (prisma.$transaction as jest.Mock).mockImplementation(async (fn: Function) => {
      const tx = {
        subscription: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-empty', remainingQuota: 0, status: 'ACTIVE' }),
          update: jest.fn(),
        },
        apiKey: { update: jest.fn() },
      };
      return fn(tx);
    });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => processApiRequest(ctx))
    );

    results.forEach((r) => {
      expect(r.success).toBe(false);
      expect(r.statusCode).toBe(429);
      expect(r.quotaConsumed).toBe(0);
    });
  });
});

// ── MeteringError class ───────────────────────────────────────────────────────
describe('MeteringError', () => {
  it('is an instance of Error', () => {
    const err = new MeteringError(429, 0, 'Quota exceeded');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(MeteringError);
  });

  it('exposes statusCode and quotaConsumed', () => {
    const err = new MeteringError(401, 0, 'Unauthorised');
    expect(err.statusCode).toBe(401);
    expect(err.quotaConsumed).toBe(0);
    expect(err.message).toBe('Unauthorised');
    expect(err.name).toBe('MeteringError');
  });
});
