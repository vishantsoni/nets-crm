import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireAuth(req);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    user: {
      id: auth.session.sub,
      role: auth.session.role,
      email: auth.session.email,
      name: auth.session.name,
    },
  });
}
