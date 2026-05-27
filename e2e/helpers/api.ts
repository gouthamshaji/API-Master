/**
 * E2E test helper — thin wrappers around the APIMaster REST API.
 * All helpers use fetch() so they work from both Playwright page context
 * and Node.js (API worker context).
 */

import type { APIRequestContext } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

// ── Auth helpers ──────────────────────────────────────────────────────────────

export async function registerUser(
  request: APIRequestContext,
  email: string,
  password: string,
  name: string
) {
  return request.post(`${BASE}/api/auth/register`, {
    data: { email, password, name },
  });
}

export async function loginUser(
  request: APIRequestContext,
  email: string,
  password: string
) {
  return request.post(`${BASE}/api/auth/login`, {
    data: { email, password },
  });
}

export async function getMe(request: APIRequestContext) {
  return request.get(`${BASE}/api/auth/me`);
}

export async function logoutUser(request: APIRequestContext) {
  return request.post(`${BASE}/api/auth/logout`);
}

// ── API key helpers ───────────────────────────────────────────────────────────

export async function listApiKeys(request: APIRequestContext) {
  return request.get(`${BASE}/api/keys`);
}

export async function createApiKey(
  request: APIRequestContext,
  subscriptionId: string,
  name: string
) {
  return request.post(`${BASE}/api/keys`, {
    data: { subscriptionId, name },
  });
}

export async function revokeApiKey(request: APIRequestContext, keyId: string) {
  return request.delete(`${BASE}/api/keys/${keyId}`);
}

// ── Marketplace helpers ───────────────────────────────────────────────────────

export async function listApis(request: APIRequestContext) {
  return request.get(`${BASE}/api/marketplace/apis`);
}

export async function getApi(request: APIRequestContext, slug: string) {
  return request.get(`${BASE}/api/marketplace/apis/${slug}`);
}

// ── Subscription helpers ──────────────────────────────────────────────────────

export async function subscribe(request: APIRequestContext, apiId: string) {
  return request.post(`${BASE}/api/subscriptions/subscribe`, {
    data: { apiId },
  });
}

export async function confirmPayment(
  request: APIRequestContext,
  subscriptionId: string
) {
  return request.post(`${BASE}/api/payments/confirm`, {
    data: {
      subscriptionId,
      amount: 29.99,
      currency: 'USD',
      method: 'CARD',
    },
  });
}

// ── Metering invoke ───────────────────────────────────────────────────────────

export async function invokeApi(
  request: APIRequestContext,
  rawApiKey: string,
  endpoint = '/v1/test'
) {
  return request.post(`${BASE}/api/v1/invoke`, {
    headers: { Authorization: `Bearer ${rawApiKey}` },
    data: { endpoint, method: 'GET' },
  });
}

// ── Unique test email generator ───────────────────────────────────────────────

export function uniqueEmail(prefix = 'test') {
  return `${prefix}+${Date.now()}@apimaster-e2e.test`;
}
