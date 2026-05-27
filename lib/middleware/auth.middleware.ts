import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import type { JWTPayload } from '@/lib/auth';

export interface AuthenticatedRequest extends NextRequest {
  user: JWTPayload;
}

const COOKIE_NAME = 'auth_token';

/**
 * Extract and verify the JWT from the request.
 * Checks both httpOnly cookie and Authorization Bearer header.
 * Returns the decoded payload or null if invalid/missing.
 */
export function getAuthUser(request: NextRequest): JWTPayload | null {
  try {
    // 1. Try httpOnly cookie first (preferred)
    const cookie = request.cookies.get(COOKIE_NAME)?.value;
    if (cookie) return verifyToken(cookie);

    // 2. Fall back to Authorization header (for API clients)
    const header = request.headers.get('Authorization');
    if (header?.startsWith('Bearer ')) {
      return verifyToken(header.slice(7));
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Middleware guard: requires a valid JWT.
 * Returns a 401 response if authentication fails, null otherwise.
 */
export function requireAuth(
  request: NextRequest
): { user: JWTPayload } | NextResponse {
  const user = getAuthUser(request);
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'Authentication required' },
      { status: 401 }
    );
  }
  return { user };
}

/**
 * Middleware guard: requires a valid JWT with ADMIN role.
 */
export function requireAdmin(
  request: NextRequest
): { user: JWTPayload } | NextResponse {
  const user = getAuthUser(request);
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'Authentication required' },
      { status: 401 }
    );
  }
  if (user.role !== 'ADMIN') {
    return NextResponse.json(
      { success: false, error: 'Admin access required' },
      { status: 403 }
    );
  }
  return { user };
}

/** Set the auth cookie on a response (httpOnly, SameSite=Lax). */
export function setAuthCookie(response: NextResponse, token: string): void {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  });
}

/** Clear the auth cookie. */
export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
}

/** Check auth from server component via cookies() */
export function isAuthResponse(
  result: { user: JWTPayload } | NextResponse
): result is NextResponse {
  return result instanceof NextResponse;
}
