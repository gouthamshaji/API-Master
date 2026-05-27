import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  let body: { publish: boolean } = { publish: true };
  try { body = await request.json(); } catch { /* defaults to publish:true */ }

  try {
    const api = await AdminService.publishApi(id, body.publish ?? true, auth.user.userId);
    return NextResponse.json({ success: true, data: api });
  } catch (e) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : 'Failed' }, { status: 500 });
  }
}
