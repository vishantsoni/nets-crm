import { NextResponse } from 'next/server';
import { z } from 'zod';
import { attachSessionCookie, createAuthToken, verifyAdminLogin, verifyStaffLogin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  role: z.enum(['admin', 'staff']),
  email: z.string().trim().email().max(190),
  password: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 400 });
  }

  const { role, email, password } = parsed.data;
  const user =
    role === 'admin'
      ? await verifyAdminLogin(email, password)
      : await verifyStaffLogin(email, password);

  if (!user) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const token = createAuthToken(user);
  const res = NextResponse.json({ token, user });
  attachSessionCookie(res, token);
  return res;
}
