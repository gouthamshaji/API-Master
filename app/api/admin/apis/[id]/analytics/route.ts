import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  try {
    const data = await AdminService.getApiAnalytics(id);
    return NextResponse.json({ success: true, data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed';
    return NextResponse.json({ success: false, error: msg }, { status: msg === 'API not found' ? 404 : 500 });
  }
}
