import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

/**
 * GET /api/admin/subscribers/{id}
 * Returns full subscriber details including user info, API, and active API keys.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  try {
    const sub = await AdminService.getSubscriberDetails(id);
    if (!sub) return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: sub });
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Failed to fetch subscriber' }, { status: 500 });
  }
}
