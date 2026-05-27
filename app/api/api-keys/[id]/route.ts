import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import prisma from '@/lib/prisma';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  const { id } = await params;

  try {
    const apiKey = await prisma.apiKey.findFirst({
      where: { id, userId: auth.user.userId, isActive: true, deletedAt: null },
    });
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key not found or already revoked' },
        { status: 404 }
      );
    }

    await prisma.apiKey.update({
      where: { id },
      data: { isActive: false, revokedAt: new Date() },
    });

    return NextResponse.json({ success: true, message: 'API key revoked successfully' });
  } catch (error) {
    console.error('[DELETE /api/api-keys/:id]', error);
    return NextResponse.json({ success: false, error: 'Failed to revoke API key' }, { status: 500 });
  }
}
