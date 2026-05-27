import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

/**
 * POST /api/admin/apis/{id}/archive
 *
 * Archives an API (status → ARCHIVED) without deleting it.
 * Used when the API has active subscribers — preserves their access
 * while hiding the API from the marketplace.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  try {
    const api = await AdminService.archiveApiById(id, auth.user.userId);
    return NextResponse.json({ success: true, data: api });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : 'Archive failed' },
      { status: 500 }
    );
  }
}
