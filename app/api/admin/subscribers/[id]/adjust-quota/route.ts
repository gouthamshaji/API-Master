import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AdminService } from '@/services/admin.service';

const schema = z.object({
  type:   z.enum(['ADD', 'REMOVE', 'SET', 'RESET']),
  amount: z.number().int().min(0).optional(),
  reason: z.string().min(1).max(500).trim(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAdmin(request);
  if (isAuthResponse(auth)) return auth;
  const { id } = await params;

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 }); }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { type, amount, reason } = parsed.data;
  if (type !== 'RESET' && (amount === undefined || amount === null)) {
    return NextResponse.json({ success: false, error: 'amount is required for ADD/REMOVE/SET' }, { status: 400 });
  }

  try {
    const result = await AdminService.adjustQuota(id, type, amount, reason, auth.user.userId);
    return NextResponse.json({ success: true, data: result });
  } catch (e) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : 'Adjustment failed' }, { status: 500 });
  }
}
