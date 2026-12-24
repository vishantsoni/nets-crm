import { NextResponse } from 'next/server';
import { z } from 'zod';
import { attachSessionCookie, claimAdminPassword, createAuthToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const setupSchema = z.object({
  email: z.string().trim().email().max(190),
  password: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid email and a password of at least 8 characters.' },
      { status: 400 }
    );
  }

  const result = await claimAdminPassword(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    if (result.reason === 'already_configured') {
      return NextResponse.json(
        { error: 'Admin account is already configured. Please sign in.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Could not complete admin setup.' }, { status: 500 });
  }

  const token = createAuthToken(result.user);
  const res = NextResponse.json({ token, user: result.user }, { status: 201 });
  attachSessionCookie(res, token);
  return res;
}
