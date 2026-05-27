import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { DashboardService } from '@/services/dashboard.service';

export async function GET(request: NextRequest) {
  const authResult = requireAuth(request);
  if (isAuthResponse(authResult)) return authResult;

  try {
    const { searchParams } = request.nextUrl;
    const logs = await DashboardService.getLogs(authResult.user.userId, {
      apiId:          searchParams.get('apiId')          ?? undefined,
      subscriptionId: searchParams.get('subscriptionId') ?? undefined,
      status:         searchParams.get('status')         ?? undefined,
      startDate:      searchParams.get('startDate')      ?? undefined,
      endDate:        searchParams.get('endDate')        ?? undefined,
      page:           Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10)),
      limit:          Math.min(100, parseInt(searchParams.get('limit') ?? '50', 10)),
    });
    return NextResponse.json({ success: true, data: logs });
  } catch (error) {
    console.error('[GET /api/dashboard/logs]', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch logs' }, { status: 500 });
  }
}
