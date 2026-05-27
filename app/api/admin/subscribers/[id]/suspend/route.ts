import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

/**
 * PATCH /api/admin/subscribers/{id}/suspend
 * Suspends (or reactivates) a subscription and deactivates its API keys.
 * Body: { suspend: boolean }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  let body: { suspend?: boolean } = {};
  try { body = await request.json(); }
  catch { /* body defaults to {} — treated as suspend: true */ }

  const shouldSuspend = body.suspend !== false;

  try {
    const sub = shouldSuspend
      ? await AdminService.suspendSubscription(id, auth.user.userId)
      : await AdminService.reactivateSubscription(id, auth.user.userId);
    return NextResponse.json({ success: true, data: sub });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Operation failed';
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
