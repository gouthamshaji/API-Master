import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

const createSchema = z.object({
  name:          z.string().min(2).max(100).trim(),
  slug:          z.string().min(2).max(100).regex(/^[a-z0-9-]+$/).trim(),
  description:   z.string().min(10).max(2000).trim(),
  categoryId:    z.string().min(1),
  endpoint:      z.string().url(),
  method:        z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).optional().default('GET'),
  version:       z.string().optional().default('1.0.0'),
  pricingLabel:  z.string().min(1).max(50),
  quotaPackSize: z.number().int().min(100).max(10_000_000),
  mockResponse:  z.unknown(),
  status:        z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional().default('DRAFT'),
});

export async function GET(request: NextRequest) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  try {
    const apis = await AdminService.getAllApis();
    return NextResponse.json({ success: true, data: apis });
  } catch (e) {
    return NextResponse.json({ success: false, error: 'Failed to fetch APIs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 }); }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const api = await AdminService.createApi(parsed.data, auth.user.userId);
    return NextResponse.json({ success: true, data: api }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Failed to create API';
    const status = msg.includes('unique') ? 409 : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
