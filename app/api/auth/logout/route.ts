import { NextResponse } from 'next/server';
import { clearSessionCookie, isSafeCookieMutationRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!isSafeCookieMutationRequest(req)) {
    return NextResponse.json({ error: 'Forbidden: invalid request origin.' }, { status: 403 });
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
