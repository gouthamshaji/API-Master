import { NextResponse } from 'next/server';
import { clearAuthCookie } from '@/lib/middleware/auth.middleware';

export async function POST() {
  const response = NextResponse.json({ success: true, message: 'Logged out' });
  clearAuthCookie(response);
  return response;
}
