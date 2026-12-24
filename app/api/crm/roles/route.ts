import { NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { requireAuth } from '@/lib/auth';
import { REPORTING_DESIGNATIONS } from '@/lib/types';

export const dynamic = 'force-dynamic';

const crudSchema = z.object({
  read: z.boolean(),
  add: z.boolean(),
  edit: z.boolean(),
  delete: z.boolean(),
});

const roleSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).default(''),
  defaultDesignation: z.enum(REPORTING_DESIGNATIONS).default('Executive'),
  isSystem: z.boolean().optional(),
  permissions: z.object({
    dashboard: crudSchema,
    staff: crudSchema,
    locations: crudSchema,
    visits: crudSchema,
    quotations: crudSchema,
    settings: crudSchema,
    roles: crudSchema,
  }),
});

const deleteSchema = z.object({
  id: z.string().min(1).max(64),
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

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid role payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const r = parsed.data;
    await pool.execute(
      `INSERT INTO roles (id, name, description, default_designation, is_system, permissions)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         description = VALUES(description),
         default_designation = VALUES(default_designation),
         permissions = VALUES(permissions)`,
      [
        r.id,
        r.name,
        r.description,
        r.defaultDesignation,
        r.isSystem ? 1 : 0,
        JSON.stringify(r.permissions),
      ]
    );
    return NextResponse.json({ ok: true, id: r.id });
  } catch (err) {
    console.error('MySQL role POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save role.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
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

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid role ID.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const [assignedRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM staff WHERE role_id = ?',
      [parsed.data.id]
    );
    if (Number(assignedRows[0]?.cnt ?? 0) > 0) {
      return NextResponse.json(
        { error: 'Cannot delete a role while staff members are assigned to it.' },
        { status: 409 }
      );
    }
    await pool.execute('DELETE FROM roles WHERE id = ?', [parsed.data.id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL role DELETE error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to delete role.' }, { status: 500 });
  }
}
