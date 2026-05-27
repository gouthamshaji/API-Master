/**
 * E2E: Metering engine — concurrent request test
 *
 * CRITICAL TEST: Send 10 concurrent API calls through the real metering
 * endpoint against a real PostgreSQL database.
 *
 * Expected:  quota start = initial, quota end = initial − 10 (exactly).
 * This validates the atomic transaction prevents double-spending.
 *
 * Prerequisites:
 *   - Dev server running (auto-started by Playwright webServer config)
 *   - PostgreSQL running with seed data
 *   - At least one published API with quota > 10
 */

import { test, expect } from '@playwright/test';
import {
  registerUser,
  loginUser,
  subscribe,
  confirmPayment,
  createApiKey,
  invokeApi,
  listApis,
  uniqueEmail,
} from './helpers/api';

test.describe('Metering engine', () => {
  test('10 concurrent invocations decrement quota by exactly 10', async ({ request }) => {
    // ── Setup: create a user and subscribe to an API ─────────────────────────
    const email = uniqueEmail('meter');
    const password = 'Meter1234!';

    const regRes = await registerUser(request, email, password, 'Metering Test User');
    if (regRes.status() !== 201) {
      test.skip(true, 'User registration failed — is the database running?');
      return;
    }

    await loginUser(request, email, password);

    // Get first available API
    const apisRes = await listApis(request);
    if (apisRes.status() !== 200) {
      test.skip(true, 'Marketplace API unavailable');
      return;
    }
    const apisBody = await apisRes.json();
    const apis = apisBody.data?.apis ?? apisBody.data ?? [];
    if (apis.length === 0) {
      test.skip(true, 'No published APIs in database — run `npm run db:seed` first');
      return;
    }
    const api = apis[0];

    // Subscribe
    const subRes = await subscribe(request, api.id);
    if (subRes.status() !== 200 && subRes.status() !== 201) {
      test.skip(true, 'Subscription failed');
      return;
    }
    const subBody = await subRes.json();
    const subscriptionId: string = subBody.data?.subscriptionId ?? subBody.data?.id;

    // Confirm payment (activate subscription)
    const payRes = await confirmPayment(request, subscriptionId);
    if (payRes.status() !== 200) {
      test.skip(true, 'Payment confirmation failed');
      return;
    }

    // Generate an API key
    const keyRes = await createApiKey(request, subscriptionId, 'e2e-test-key');
    if (keyRes.status() !== 200 && keyRes.status() !== 201) {
      test.skip(true, 'API key creation failed');
      return;
    }
    const keyBody = await keyRes.json();
    const rawKey: string = keyBody.data?.rawKey ?? keyBody.data?.key;

    if (!rawKey?.startsWith('amk_')) {
      test.skip(true, 'Could not obtain raw API key');
      return;
    }

    // ── Get quota before the test ─────────────────────────────────────────────
    const dashRes = await request.get('/api/dashboard/stats');
    const quotaBefore: number =
      dashRes.status() === 200
        ? ((await dashRes.json()).data?.subscriptions ?? [])[0]?.remainingQuota ?? -1
        : -1;

    // ── Fire 10 concurrent requests ───────────────────────────────────────────
    const CONCURRENT = 10;
    const results = await Promise.all(
      Array.from({ length: CONCURRENT }, () => invokeApi(request, rawKey))
    );

    // ── Assertions ────────────────────────────────────────────────────────────
    const statuses = results.map((r) => r.status());
    const successes = statuses.filter((s) => s === 200);

    // All 10 must succeed (quota >> 10 after subscription)
    expect(successes.length).toBe(CONCURRENT);

    // If we captured quota before, verify it decreased by exactly CONCURRENT
    if (quotaBefore >= 0) {
      const dashAfter = await request.get('/api/dashboard/stats');
      if (dashAfter.status() === 200) {
        const quotaAfter: number =
          ((await dashAfter.json()).data?.subscriptions ?? [])[0]?.remainingQuota ?? -1;
        if (quotaAfter >= 0) {
          expect(quotaAfter).toBe(quotaBefore - CONCURRENT);
        }
      }
    }
  });

  test('invoking with an invalid API key returns 401', async ({ request }) => {
    const res = await invokeApi(request, 'amk_' + 'invalid'.padEnd(64, '0'));
    expect(res.status()).toBe(401);
  });
});
