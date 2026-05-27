import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, isAuthResponse } from '@/lib/middleware/auth.middleware';
import { AuthService } from '@/services/auth.service';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const user = await AuthService.getUserById(auth.user.userId);

    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, error: 'User not found or inactive' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: user });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch user' },
      { status: 500 }
    );
  }
}
