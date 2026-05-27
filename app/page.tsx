import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'apimaster-secret-change-in-production'
);

export default async function RootPage() {
  // If authenticated, redirect to appropriate dashboard
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      if (payload.role === 'ADMIN') {
        redirect('/admin/dashboard');
      }
      redirect('/dashboard');
    } catch {
      // Invalid token — fall through to marketplace
    }
  }

  // Unauthenticated users see the marketplace
  redirect('/marketplace');
}
