import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { DashboardService } from '@/services/dashboard.service';

export async function GET(request: NextRequest) {
  const authResult = requireAuth(request);
  if (isAuthResponse(authResult)) return authResult;

  try {
    const stats = await DashboardService.getStats(authResult.user.userId);
    return NextResponse.json({ success: true, data: stats });
  } catch (error) {
    console.error('[GET /api/dashboard/stats]', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch dashboard stats' }, { status: 500 });
  }
}
