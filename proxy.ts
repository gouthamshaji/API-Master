import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'apimaster-secret-change-in-production'
);

// Routes that require authentication (any role)
const PROTECTED_USER_PATHS = [
  '/dashboard',
  '/api-keys',
  '/playground',
  '/logs',
  '/checkout',
  '/payment-success',
  '/payment',
];

// Routes that require ADMIN role
const PROTECTED_ADMIN_PATHS = ['/admin'];

// Auth pages — redirect away if already logged in
const AUTH_PAGES = ['/login', '/register'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip Next.js internals and static files
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.') // static files
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('auth_token')?.value;
  let payload: { userId: string; role: string } | null = null;

  if (token) {
    try {
      const { payload: decoded } = await jwtVerify(token, JWT_SECRET);
      payload = decoded as { userId: string; role: string };
    } catch {
      // Token is invalid or expired — treat as unauthenticated
      payload = null;
    }
  }

  // ── Already logged-in users visiting auth pages → redirect away ──────────
  if (AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    if (payload) {
      const dest = payload.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard';
      return NextResponse.redirect(new URL(dest, request.url));
    }
    return NextResponse.next();
  }

  // ── Admin login page — always accessible ─────────────────────────────────
  if (pathname === '/admin/login') {
    if (payload?.role === 'ADMIN') {
      return NextResponse.redirect(new URL('/admin/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // ── Protected admin routes ────────────────────────────────────────────────
  if (PROTECTED_ADMIN_PATHS.some((p) => pathname.startsWith(p))) {
    if (!payload) {
      return NextResponse.redirect(
        new URL(`/admin/login?from=${encodeURIComponent(pathname)}`, request.url)
      );
    }
    if (payload.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // ── Protected user routes ─────────────────────────────────────────────────
  if (PROTECTED_USER_PATHS.some((p) => pathname.startsWith(p))) {
    if (!payload) {
      return NextResponse.redirect(
        new URL(`/login?from=${encodeURIComponent(pathname)}`, request.url)
      );
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};
