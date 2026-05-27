import { NextRequest, NextResponse } from 'next/server';
import { processApiRequest } from '@/lib/metering';
import { validateApiKeyFormat } from '@/lib/api-key';

/**
 * POST /api/v1/invoke
 *
 * The core metering endpoint. Authentication is via API key only — no JWT.
 *
 * Request:
 *   Authorization: Bearer amk_<64-hex-chars>   (or X-API-Key header)
 *   Body (optional): { path?: string, method?: string, params?: object }
 *
 * Response:
 *   200: { success: true, data: <mock>, meta: { quotaConsumed, remainingQuota, responseTimeMs } }
 *   401: { success: false, error: "Invalid or inactive API key" }
 *   429: { success: false, error: "Quota exceeded..." }
 *   500: { success: false, error: "Internal server error" }
 */
export async function POST(request: NextRequest) {
  // ── 1. Extract API key ────────────────────────────────────────────────────
  const authHeader = request.headers.get('Authorization') ?? '';
  const xApiKey    = request.headers.get('X-API-Key') ?? '';

  let apiKey = '';
  if (authHeader.startsWith('Bearer ')) apiKey = authHeader.slice(7).trim();
  else if (xApiKey)                      apiKey = xApiKey.trim();

  if (!apiKey) {
    return NextResponse.json(
      { success: false, error: 'Missing API key. Use Authorization: Bearer amk_... or X-API-Key header.' },
      { status: 401 }
    );
  }

  if (!validateApiKeyFormat(apiKey)) {
    return NextResponse.json(
      { success: false, error: 'Malformed API key. Expected format: amk_<64-hex-chars>' },
      { status: 401 }
    );
  }

  // ── 2. Parse optional body ────────────────────────────────────────────────
  let body: { path?: string; method?: string; params?: Record<string, unknown> } = {};
  try {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('application/json') && request.body) {
      body = await request.json();
    }
  } catch {
    // Body parse failure is non-fatal — treat as empty
  }

  const method = (body.method ?? 'GET').toUpperCase();
  const pathSuffix = body.path ?? '';

  // ── 3. Process via metering engine (atomic quota decrement) ───────────────
  const result = await processApiRequest({
    apiKey,
    endpoint: pathSuffix,   // metering logs this; actual routing is mock-based
    method,
    ipAddress: request.headers.get('x-forwarded-for')
      ?? request.headers.get('x-real-ip')
      ?? 'unknown',
    userAgent: request.headers.get('user-agent') ?? undefined,
  });

  // ── 4. Map result to HTTP response ─────────────────────────────────────────
  if (!result.success) {
    const status = result.statusCode === 429 ? 429
                 : result.statusCode === 401 ? 401
                 : 500;
    return NextResponse.json(
      {
        success: false,
        error: result.message,
        meta: {
          responseTimeMs: result.responseTimeMs,
          quotaConsumed:  0,
        },
      },
      { status }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: result.mockResponse,
      meta: {
        quotaConsumed:  result.quotaConsumed,
        remainingQuota: result.subscription!.remainingQuota,
        responseTimeMs: result.responseTimeMs,
      },
    },
    {
      status: 200,
      headers: {
        'X-Quota-Consumed':  String(result.quotaConsumed),
        'X-Quota-Remaining': String(result.subscription!.remainingQuota),
        'X-Response-Time':   `${result.responseTimeMs}ms`,
      },
    }
  );
}

// GET is intentionally not supported — force explicit POST for quota tracking
export async function GET() {
  return NextResponse.json(
    { success: false, error: 'Use POST /api/v1/invoke to call an API.' },
    { status: 405 }
  );
}
