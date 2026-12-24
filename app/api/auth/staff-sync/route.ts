import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, setMemoryStaffActive, upsertMemoryStaffCred } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const syncUpsertSchema = z.object({
  action: z.literal('upsert'),
  id: z.string().min(1).max(64),
  email: z.string().trim().email().max(190),
  name: z.string().trim().min(1).max(160),
  password: z.string().max(128).optional(),
  active: z.boolean(),
});

const syncToggleSchema = z.object({
  action: z.literal('toggle'),
  id: z.string().min(1).max(64),
  active: z.boolean(),
});

const bodySchema = z.union([syncUpsertSchema, syncToggleSchema]);

export async function POST(req: Request) {
  const auth = requireAuth(req, ['admin']);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staff sync payload.' }, { status: 400 });
  }

  if (parsed.data.action === 'upsert') {
    const syncRes = upsertMemoryStaffCred(parsed.data);
    if (!syncRes.ok) {
      return NextResponse.json(
        { error: 'Password is required when creating a new staff account.' },
        { status: 400 }
      );
    }
  } else {
    setMemoryStaffActive(parsed.data.id, parsed.data.active);
  }

  return NextResponse.json({ ok: true });
}
