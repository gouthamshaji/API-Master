import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware/auth.middleware';
import { processApiRequestByKeyId, processApiRequest } from '@/lib/metering';
import { validateApiKeyFormat } from '@/lib/api-key';

/**
 * POST /api/dashboard/playground-invoke
 *
 * Session-authenticated playground variant of the metering endpoint.
 * Accepts EITHER:
 *   A) { keyId }   — use a saved API key by its DB ID (no raw key needed)
 *   B) { rawKey }  — use a manually pasted raw API key
 *
 * Both paths run the same atomic quota-decrement engine.
 * The keyId path verifies ownership against the logged-in user's session.
 */
export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (auth instanceof NextResponse) return auth; // 401 redirect

  const userId = auth.user.userId;

  let body: {
    keyId?: string;
    rawKey?: string;
    endpoint?: string;
    method?: string;
    params?: Record<string, unknown>;
  } = {};

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body' }, { status: 400 });
  }

  const context = {
    endpoint: body.endpoint ?? '/',
    method: (body.method ?? 'GET').toUpperCase(),
    ipAddress: request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? 'playground',
    userAgent: request.headers.get('user-agent') ?? undefined,
  };

  // ── Path A: key ID (preferred — no raw key needed) ───────────────────────
  if (body.keyId) {
    const result = await processApiRequestByKeyId(body.keyId, userId, context);
    return buildResponse(result);
  }

  // ── Path B: raw key (manual paste) ───────────────────────────────────────
  if (body.rawKey) {
    const rawKey = body.rawKey.trim();
    if (!validateApiKeyFormat(rawKey)) {
      return NextResponse.json(
        { success: false, error: 'Malformed API key. Expected format: amk_<64-hex-chars>' },
        { status: 401 }
      );
    }
    const result = await processApiRequest({ apiKey: rawKey, ...context });
    return buildResponse(result);
  }

  return NextResponse.json(
    { success: false, error: 'Provide either keyId or rawKey in the request body.' },
    { status: 400 }
  );
}

function buildResponse(result: Awaited<ReturnType<typeof processApiRequestByKeyId>>) {
  if (!result.success) {
    const status = result.statusCode === 429 ? 429 : result.statusCode === 401 ? 401 : 500;
    return NextResponse.json(
      { success: false, error: result.message, meta: { responseTimeMs: result.responseTimeMs, quotaConsumed: 0 } },
      { status }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: result.mockResponse,
      meta: {
        quotaConsumed: result.quotaConsumed,
        remainingQuota: result.subscription!.remainingQuota,
        responseTimeMs: result.responseTimeMs,
      },
    },
    {
      status: 200,
      headers: {
        'X-Quota-Consumed': String(result.quotaConsumed),
        'X-Quota-Remaining': String(result.subscription!.remainingQuota),
      },
    }
  );
}
