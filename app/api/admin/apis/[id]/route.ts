import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

const updateSchema = z.object({
  name:          z.string().min(2).max(100).optional(),
  slug:          z.string().min(1).max(100).optional(),
  description:   z.string().min(10).max(2000).optional(),
  categoryId:    z.string().min(1).optional(),
  endpoint:      z.string().url().optional(),
  method:        z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).optional(),
  version:       z.string().optional(),
  pricingLabel:  z.string().min(1).max(50).optional(),
  quotaPackSize: z.number().int().min(100).optional(),
  mockResponse:  z.unknown().optional(),
  status:        z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  try {
    const api = await AdminService.getApiById(id);
    if (!api) return NextResponse.json({ success: false, error: 'API not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: api });
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Failed to fetch API' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 }); }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const api = await AdminService.updateApi(id, parsed.data, auth.user.userId);
    return NextResponse.json({ success: true, data: api });
  } catch (e) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : 'Update failed' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  try {
    await AdminService.deleteApi(id, auth.user.userId);
    return NextResponse.json({ success: true, message: 'API deleted' });
  } catch (e: unknown) {
    const err = e as Error & { code?: string; count?: number };
    if (err.code === 'HAS_SUBSCRIBERS') {
      return NextResponse.json({ success: false, error: err.message, subscriberCount: err.count }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: err.message ?? 'Delete failed' }, { status: 500 });
  }
}
