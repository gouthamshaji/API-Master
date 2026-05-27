import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;

  const { searchParams } = request.nextUrl;
  try {
    const data = await AdminService.getAllSubscribers({
      apiId:  searchParams.get('apiId')  ?? undefined,
      status: searchParams.get('status') ?? undefined,
      page:   Math.max(1, parseInt(searchParams.get('page')  ?? '1',  10)),
      limit:  Math.min(100, parseInt(searchParams.get('limit') ?? '30', 10)),
    });
    return NextResponse.json({ success: true, data });
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Failed to fetch subscribers' }, { status: 500 });
  }
}
