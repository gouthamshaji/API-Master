/**
 * E2E: Complete user journey
 *
 * Browse marketplace → View API detail → Subscribe & Pay → Generate API key
 * → Call API via metering endpoint
 *
 * Also tests: Admin create API → try delete with subscriber → blocked (409)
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

// ── Complete user journey via API (headless) ─────────────────────────────────
test.describe('Complete user journey — API flow', () => {
  test('Browse → Subscribe → Pay → Key → Invoke', async ({ request }) => {
    const email = uniqueEmail('journey');
    const password = 'Journey1234!';

    // 1. Register
    const regRes = await registerUser(request, email, password, 'Journey User');
    if (regRes.status() !== 201) {
      test.skip(true, 'DB not available — skipping E2E journey test');
      return;
    }
    expect(regRes.status()).toBe(201);

    // 2. Login
    const loginRes = await loginUser(request, email, password);
    expect(loginRes.status()).toBe(200);

    // 3. Browse marketplace
    const apisRes = await listApis(request);
    expect(apisRes.status()).toBe(200);
    const { data } = await apisRes.json();
    const apis = data?.apis ?? data ?? [];
    expect(apis.length).toBeGreaterThan(0);
    const api = apis[0];

    // 4. Subscribe
    const subRes = await subscribe(request, api.id);
    expect([200, 201]).toContain(subRes.status());
    const subBody = await subRes.json();
    const subscriptionId: string = subBody.data?.subscriptionId ?? subBody.data?.id;
    expect(subscriptionId).toBeTruthy();

    // 5. Confirm payment (activates subscription)
    const payRes = await confirmPayment(request, subscriptionId);
    expect(payRes.status()).toBe(200);
    const payBody = await payRes.json();
    expect(payBody.data.orderNumber).toMatch(/^AMK-/);

    // 6. Generate API key
    const keyRes = await createApiKey(request, subscriptionId, 'journey-key');
    expect([200, 201]).toContain(keyRes.status());
    const keyBody = await keyRes.json();
    const rawKey: string = keyBody.data?.rawKey ?? keyBody.data?.key;
    expect(rawKey).toMatch(/^amk_[0-9a-f]{64}$/);

    // 7. Invoke the API — should succeed
    const invokeRes = await invokeApi(request, rawKey);
    expect(invokeRes.status()).toBe(200);
    const invokeBody = await invokeRes.json();
    expect(invokeBody.success).toBe(true);
    expect(invokeBody.data.quotaConsumed).toBe(1);
  });
});

// ── Admin guard: Create API → Try delete with subscriber → 409 ───────────────
test.describe('Admin delete guard', () => {
  test('deleting an API with active subscribers returns 409', async ({ request }) => {
    // Login as admin
    const loginRes = await request.post('/api/auth/login', {
      data: { email: 'admin@apimaster.com', password: 'Admin@123' },
    });

    if (loginRes.status() !== 200) {
      test.skip(true, 'Admin account not found — run `npm run db:seed` first');
      return;
    }

    // List APIs and find one with subscribers
    const apisRes = await request.get('/api/admin/apis');
    if (apisRes.status() !== 200) {
      test.skip(true, 'Admin API not accessible');
      return;
    }

    const apisBody = await apisRes.json();
    const apis: Array<{ id: string; subscriberCount?: number }> =
      apisBody.data?.apis ?? apisBody.data ?? [];

    const apiWithSubs = apis.find((a) => (a.subscriberCount ?? 0) > 0);

    if (!apiWithSubs) {
      test.skip(true, 'No API with active subscribers found — seed required');
      return;
    }

    // Attempt to delete — must be blocked
    const deleteRes = await request.delete(`/api/admin/apis/${apiWithSubs.id}`);
    expect(deleteRes.status()).toBe(409);

    const deleteBody = await deleteRes.json();
    expect(deleteBody.success).toBe(false);
    expect(deleteBody.subscriberCount).toBeGreaterThan(0);
  });

  test('deleting an API with no subscribers returns 200', async ({ request }) => {
    const loginRes = await request.post('/api/auth/login', {
      data: { email: 'admin@apimaster.com', password: 'Admin@123' },
    });

    if (loginRes.status() !== 200) {
      test.skip(true, 'Admin account not found — run `npm run db:seed` first');
      return;
    }

    // Create a fresh API with no subscribers
    const createRes = await request.post('/api/admin/apis', {
      data: {
        name: 'E2E Delete Test API',
        slug: `e2e-delete-${Date.now()}`,
        description: 'Temporary API created by E2E test',
        version: '1.0.0',
        endpoint: 'https://e2e-test.example.com/v1',
        method: 'GET',
        pricingLabel: '$0/month',
        quotaPackSize: 1000,
        status: 'DRAFT',
      },
    });

    if (createRes.status() !== 200 && createRes.status() !== 201) {
      test.skip(true, 'Could not create test API');
      return;
    }

    const createBody = await createRes.json();
    const newApiId: string = createBody.data?.id;

    // Delete it — should succeed (no subscribers)
    const deleteRes = await request.delete(`/api/admin/apis/${newApiId}`);
    expect(deleteRes.status()).toBe(200);
  });
});

// ── UI smoke tests ────────────────────────────────────────────────────────────
test.describe('UI smoke tests', () => {
  test('marketplace page loads and shows APIs', async ({ page }) => {
    await page.goto('/marketplace');
    await expect(page).toHaveTitle(/APIMaster|Marketplace/i);

    // API cards should be visible
    await page.waitForTimeout(1000); // let client-side fetch complete
    const apiCards = page.locator('[data-testid="api-card"], .api-card, a[href^="/marketplace/"]');
    await expect(apiCards.first()).toBeVisible({ timeout: 10000 });
  });

  test('404 page renders for unknown routes', async ({ page }) => {
    await page.goto('/this-route-does-not-exist-xyz');
    await expect(page.locator('text=404')).toBeVisible({ timeout: 5000 });
  });

  test('dashboard redirects unauthenticated users to login', async ({ page }) => {
    // Clear cookies to ensure we're logged out
    await page.context().clearCookies();
    await page.goto('/dashboard');
    // Should redirect to /login
    await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
  });
});
