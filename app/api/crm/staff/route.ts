import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, hashStaffPassword, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ROLE_VALUES = ['Field Sales Executive'] as const;

const saveStaffSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  initials: z.string().trim().min(1).max(8),
  phone: z.string().trim().max(40),
  email: z.string().trim().email().max(190),
  password: z.string().max(128).optional(),
  role: z.enum(ROLE_VALUES).default('Field Sales Executive'),
  locationIds: z.array(z.string().max(64)).max(50),
  active: z.boolean(),
});

const toggleStaffSchema = z.object({
  id: z.string().min(1).max(64),
  active: z.boolean(),
});

export async function POST(req: Request) {
  const auth = requireAuth(req, ['admin']);
  if (!auth.ok) return auth.response;

  if (!isMysqlConfigured()) {
    return NextResponse.json({ configured: false, error: 'MySQL not configured.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = saveStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staff payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const s = parsed.data;
    const hasNewPassword = Boolean(s.password && s.password.trim().length > 0);
    const passwordHash = hasNewPassword ? hashStaffPassword(s.password!.trim()) : null;

    if (passwordHash) {
      await pool.execute(
        `INSERT INTO staff
          (id, name, initials, phone, email, password_hash, role, location_ids, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           initials = VALUES(initials),
           phone = VALUES(phone),
           email = VALUES(email),
           password_hash = VALUES(password_hash),
           role = VALUES(role),
           location_ids = VALUES(location_ids),
           active = VALUES(active)`,
        [
          s.id,
          s.name,
          s.initials,
          s.phone,
          s.email,
          passwordHash,
          s.role,
          JSON.stringify(s.locationIds),
          s.active ? 1 : 0,
        ]
      );
    } else {
      const defaultHash = hashStaffPassword('NetsField@2026');
      await pool.execute(
        `INSERT INTO staff
          (id, name, initials, phone, email, password_hash, role, location_ids, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           initials = VALUES(initials),
           phone = VALUES(phone),
           email = VALUES(email),
           role = VALUES(role),
           location_ids = VALUES(location_ids),
           active = VALUES(active)`,
        [
          s.id,
          s.name,
          s.initials,
          s.phone,
          s.email,
          defaultHash,
          s.role,
          JSON.stringify(s.locationIds),
          s.active ? 1 : 0,
        ]
      );
    }

    return NextResponse.json({ ok: true, id: s.id });
  } catch (err) {
    console.error('MySQL staff POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save staff member.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = requireAuth(req, ['admin']);
  if (!auth.ok) return auth.response;

  if (!isMysqlConfigured()) {
    return NextResponse.json({ configured: false, error: 'MySQL not configured.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = toggleStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staff status payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    await pool.execute('UPDATE staff SET active = ? WHERE id = ?', [
      parsed.data.active ? 1 : 0,
      parsed.data.id,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL staff PATCH error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to update staff status.' }, { status: 500 });
  }
}
