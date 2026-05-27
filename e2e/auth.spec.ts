/**
 * E2E: Auth flow — register → login → access protected route → logout
 *
 * Requires: Next.js dev server + PostgreSQL running.
 * The Playwright webServer config auto-starts the dev server when not already
 * running.
 */

import { test, expect } from '@playwright/test';
import { registerUser, loginUser, getMe, logoutUser, uniqueEmail } from './helpers/api';

test.describe('Auth flow', () => {
  const email = uniqueEmail('auth');
  const password = 'Test1234!Secure';
  const name = 'E2E Test User';

  test('register creates a new user and returns user data', async ({ request }) => {
    const res = await registerUser(request, email, password, name);
    expect(res.status()).toBe(201);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.user.email).toBe(email);
    expect(body.data.user.name).toBe(name);
    expect(body.data.user).not.toHaveProperty('passwordHash');
  });

  test('login with correct credentials returns a session cookie', async ({ request }) => {
    // Ensure user exists (may already exist from previous test)
    await registerUser(request, email, password, name).catch(() => null);

    const res = await loginUser(request, email, password);
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.user.email).toBe(email);

    // Cookie must be set
    const cookies = res.headers()['set-cookie'] ?? '';
    expect(cookies).toContain('auth-token');
  });

  test('login with wrong password returns 401', async ({ request }) => {
    await registerUser(request, email, password, name).catch(() => null);

    const res = await loginUser(request, email, 'WrongPassword!');
    expect(res.status()).toBe(401);

    const body = await res.json();
    expect(body.success).toBe(false);
  });

  test('/api/auth/me returns user when authenticated', async ({ request }) => {
    await registerUser(request, email, password, name).catch(() => null);
    await loginUser(request, email, password);

    const res = await getMe(request);
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.data.email).toBe(email);
  });

  test('logout clears the auth cookie', async ({ request }) => {
    await registerUser(request, email, password, name).catch(() => null);
    await loginUser(request, email, password);

    const logoutRes = await logoutUser(request);
    expect(logoutRes.status()).toBe(200);

    // After logout, /api/auth/me should return 401
    const meRes = await getMe(request);
    expect(meRes.status()).toBe(401);
  });

  test('duplicate registration returns 409', async ({ request }) => {
    await registerUser(request, email, password, name).catch(() => null);
    const res = await registerUser(request, email, password, name);
    expect(res.status()).toBe(409);
  });
});

test.describe('Auth UI — login page', () => {
  test('login page is reachable and renders the form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('displays error message for invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'nobody@nowhere.test');
    await page.fill('input[type="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Wait for error feedback (toast or inline message)
    await expect(
      page.locator('text=/invalid|incorrect|not found/i').first()
    ).toBeVisible({ timeout: 5000 });
  });

  test('register page is reachable', async ({ page }) => {
    await page.goto('/register');
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });
});
