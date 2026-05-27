/**
 * Unit tests for lib/api-constraints.ts
 * Tests the admin delete guard: APIs with active subscribers cannot be deleted.
 */

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    subscription: {
      count: jest.fn(),
    },
    api: {
      update: jest.fn(),
    },
    adminAction: {
      create: jest.fn(),
    },
  },
}));

import prisma from '@/lib/prisma';
import {
  canDeleteApi,
  getApiSubscriberCount,
  archiveApi,
} from '@/lib/api-constraints';

beforeEach(() => {
  jest.clearAllMocks();
});

// ── canDeleteApi ──────────────────────────────────────────────────────────────
describe('canDeleteApi', () => {
  it('returns true when no active subscribers exist', async () => {
    (prisma.subscription.count as jest.Mock).mockResolvedValue(0);

    const canDelete = await canDeleteApi('api-123');

    expect(canDelete).toBe(true);
    expect(prisma.subscription.count).toHaveBeenCalledWith({
      where: {
        apiId: 'api-123',
        status: 'ACTIVE',
        deletedAt: null,
      },
    });
  });

  it('returns false when one active subscriber exists', async () => {
    (prisma.subscription.count as jest.Mock).mockResolvedValue(1);

    const canDelete = await canDeleteApi('api-456');

    expect(canDelete).toBe(false);
  });

  it('returns false when multiple active subscribers exist', async () => {
    (prisma.subscription.count as jest.Mock).mockResolvedValue(42);

    const canDelete = await canDeleteApi('api-789');

    expect(canDelete).toBe(false);
  });
});

// ── getApiSubscriberCount ─────────────────────────────────────────────────────
describe('getApiSubscriberCount', () => {
  it('returns the exact subscriber count from the database', async () => {
    (prisma.subscription.count as jest.Mock).mockResolvedValue(7);

    const count = await getApiSubscriberCount('api-abc');

    expect(count).toBe(7);
  });

  it('queries with the correct active + non-deleted filter', async () => {
    (prisma.subscription.count as jest.Mock).mockResolvedValue(0);

    await getApiSubscriberCount('api-xyz');

    expect(prisma.subscription.count).toHaveBeenCalledWith({
      where: {
        apiId: 'api-xyz',
        status: 'ACTIVE',
        deletedAt: null,
      },
    });
  });
});

// ── archiveApi ────────────────────────────────────────────────────────────────
describe('archiveApi — admin delete guard in action', () => {
  it('updates the API status to ARCHIVED', async () => {
    (prisma.api.update as jest.Mock).mockResolvedValue({});
    (prisma.adminAction.create as jest.Mock).mockResolvedValue({});

    await archiveApi('api-123', 'admin-1');

    expect(prisma.api.update).toHaveBeenCalledWith({
      where: { id: 'api-123' },
      data: { status: 'ARCHIVED' },
    });
  });

  it('creates an AdminAction audit log entry', async () => {
    (prisma.api.update as jest.Mock).mockResolvedValue({});
    (prisma.adminAction.create as jest.Mock).mockResolvedValue({});

    await archiveApi('api-123', 'admin-1', 'Has 3 active subscribers');

    expect(prisma.adminAction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          adminId: 'admin-1',
          action: 'UPDATE',
          targetType: 'API',
          targetId: 'api-123',
          reason: 'Has 3 active subscribers',
        }),
      })
    );
  });

  it('uses a default reason when none is provided', async () => {
    (prisma.api.update as jest.Mock).mockResolvedValue({});
    (prisma.adminAction.create as jest.Mock).mockResolvedValue({});

    await archiveApi('api-123', 'admin-1');

    expect(prisma.adminAction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reason: expect.stringContaining('archived'),
        }),
      })
    );
  });

  it('simulates the admin flow: try delete → blocked → archive instead', async () => {
    // Step 1: Check if deletable
    (prisma.subscription.count as jest.Mock).mockResolvedValue(3); // 3 active subscribers
    const canDelete = await canDeleteApi('api-with-subs');
    expect(canDelete).toBe(false); // BLOCKED — cannot delete

    // Step 2: Admin falls back to archiving
    (prisma.api.update as jest.Mock).mockResolvedValue({});
    (prisma.adminAction.create as jest.Mock).mockResolvedValue({});
    await archiveApi('api-with-subs', 'admin-1', 'API archived (has active subscribers)');

    // Both DB writes must have happened
    expect(prisma.api.update).toHaveBeenCalledTimes(1);
    expect(prisma.adminAction.create).toHaveBeenCalledTimes(1);
  });
});
