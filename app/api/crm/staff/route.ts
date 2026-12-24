import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, hashStaffPassword, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { requireAuth } from '@/lib/auth';

import { REPORTING_DESIGNATIONS } from '@/lib/types';

export const dynamic = 'force-dynamic';

const saveStaffSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  initials: z.string().trim().min(1).max(8),
  phone: z.string().trim().max(40),
  email: z.string().trim().email().max(190),
  password: z.string().max(128).optional(),
  role: z.string().trim().min(1).max(80).default('Field Sales Executive'),
  roleId: z.string().max(64).optional().nullable(),
  reportingDesignation: z.enum(REPORTING_DESIGNATIONS).default('Executive'),
  reportingManagerId: z.string().max(64).optional().nullable(),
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
    const normalizedEmail = s.email.trim().toLowerCase();
    const hasNewPassword = Boolean(s.password && s.password.trim().length > 0);
    const passwordHash = hasNewPassword ? hashStaffPassword(s.password!.trim()) : null;

    if (passwordHash) {
      await pool.execute(
        `INSERT INTO staff
          (id, name, initials, phone, email, password_hash, role, role_id, reporting_designation, reporting_manager_id, location_ids, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           initials = VALUES(initials),
           phone = VALUES(phone),
           email = VALUES(email),
           password_hash = VALUES(password_hash),
           role = VALUES(role),
           role_id = VALUES(role_id),
           reporting_designation = VALUES(reporting_designation),
           reporting_manager_id = VALUES(reporting_manager_id),
           location_ids = VALUES(location_ids),
           active = VALUES(active)`,
        [
          s.id,
          s.name,
          s.initials,
          s.phone,
          normalizedEmail,
          passwordHash,
          s.role,
          s.roleId ?? null,
          s.reportingDesignation,
          s.reportingManagerId ?? null,
          JSON.stringify(s.locationIds),
          s.active ? 1 : 0,
        ]
      );
    } else {
      const [updateResult] = await pool.execute(
        `UPDATE staff
         SET name = ?, initials = ?, phone = ?, email = ?, role = ?, role_id = ?, reporting_designation = ?, reporting_manager_id = ?, location_ids = ?, active = ?
         WHERE id = ?`,
        [
          s.name,
          s.initials,
          s.phone,
          normalizedEmail,
          s.role,
          s.roleId ?? null,
          s.reportingDesignation,
          s.reportingManagerId ?? null,
          JSON.stringify(s.locationIds),
          s.active ? 1 : 0,
          s.id,
        ]
      );
      const affected = (updateResult as { affectedRows?: number }).affectedRows ?? 0;
      if (affected === 0) {
        return NextResponse.json(
          { error: 'Password is required when creating a new staff account.' },
          { status: 400 }
        );
      }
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
