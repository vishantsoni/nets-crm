import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const institutionSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(180).optional(),
  locationId: z.string().min(1).max(64),
  address: z.string().trim().max(300),
  contactPerson: z.string().trim().max(160),
  designation: z.string().trim().max(120),
  phone: z.string().trim().max(40),
  gstin: z.string().trim().max(32).optional(),
  state: z.string().trim().max(100).optional(),
  status: z.enum(['Open', 'Closed']).default('Open'),
  closedByStaffId: z.string().max(64).optional(),
  closedAt: z.string().max(20).optional(),
});

const postSchema = z.object({
  institutions: z.array(institutionSchema).min(1).max(500),
});

const statusSchema = z.object({
  id: z.string().min(1).max(64),
  status: z.enum(['Open', 'Closed']),
  closedByStaffId: z.string().max(64).optional().nullable(),
  closedAt: z.string().max(20).optional().nullable(),
});

import { getStaffRbacContext } from '@/lib/rbac-server';

export async function POST(req: Request) {
  const auth = requireAuth(req, ['admin', 'staff']);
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

  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid institution payload.' }, { status: 400 });
  }

  const isStaff = auth.session.role === 'staff';
  if (isStaff && parsed.data.institutions.length > 5) {
    return NextResponse.json(
      { error: 'Staff can add up to 5 schools per request.' },
      { status: 400 }
    );
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();

    if (isStaff) {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      if (!rbac.permissions.locations.add) {
        return NextResponse.json(
          { error: 'Permission denied: your role does not allow adding schools.' },
          { status: 403 }
        );
      }
      for (const inst of parsed.data.institutions) {
        if (!rbac.locationIds.has(inst.locationId)) {
          return NextResponse.json(
            { error: 'You can only add schools inside your assigned locations.' },
            { status: 403 }
          );
        }
      }

      let insertedCount = 0;
      let skippedDuplicates = 0;
      for (const inst of parsed.data.institutions) {
        const [dupRows] = await pool.execute(
          `SELECT id FROM institutions
           WHERE location_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?))
           LIMIT 1`,
          [inst.locationId, inst.name]
        );
        if ((dupRows as unknown[]).length > 0) {
          skippedDuplicates += 1;
          continue;
        }
        const [res] = await pool.execute(
          `INSERT IGNORE INTO institutions
            (id, name, subtitle, location_id, address, contact_person, designation, phone, gstin, state, status, closed_by_staff_id, closed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open', NULL, NULL)`,
          [
            inst.id,
            inst.name,
            inst.subtitle ?? null,
            inst.locationId,
            inst.address,
            inst.contactPerson,
            inst.designation,
            inst.phone,
            inst.gstin ?? null,
            inst.state ?? null,
          ]
        );
        const affected = (res as { affectedRows?: number }).affectedRows ?? 0;
        if (affected > 0) {
          insertedCount += 1;
        } else {
          skippedDuplicates += 1;
        }
      }

      return NextResponse.json({ ok: true, count: insertedCount, skippedDuplicates });
    }

    for (const inst of parsed.data.institutions) {
      await pool.execute(
        `INSERT INTO institutions
          (id, name, subtitle, location_id, address, contact_person, designation, phone, gstin, state, status, closed_by_staff_id, closed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           subtitle = VALUES(subtitle),
           location_id = VALUES(location_id),
           address = VALUES(address),
           contact_person = VALUES(contact_person),
           designation = VALUES(designation),
           phone = VALUES(phone),
           gstin = VALUES(gstin),
           state = VALUES(state)`,
        [
          inst.id,
          inst.name,
          inst.subtitle ?? null,
          inst.locationId,
          inst.address,
          inst.contactPerson,
          inst.designation,
          inst.phone,
          inst.gstin ?? null,
          inst.state ?? null,
          inst.status,
          inst.closedByStaffId ?? null,
          inst.closedAt ?? null,
        ]
      );
    }

    return NextResponse.json({ ok: true, count: parsed.data.institutions.length });
  } catch (err) {
    console.error('MySQL institutions POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save institutions.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = requireAuth(req, ['admin', 'staff']);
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

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid status update payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const { id, status, closedByStaffId, closedAt } = parsed.data;

    if (auth.session.role === 'staff') {
      if (status !== 'Closed') {
        return NextResponse.json(
          { error: 'Only admins can reopen closed institutions.' },
          { status: 403 }
        );
      }
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      if (!rbac.permissions.locations.edit && !rbac.permissions.visits.add) {
        return NextResponse.json(
          { error: 'Permission denied: your role cannot close leads.' },
          { status: 403 }
        );
      }
      const [instRows] = await pool.execute(
        `SELECT location_id FROM institutions WHERE id = ? LIMIT 1`,
        [id]
      );
      const list = instRows as Array<{ location_id: string }>;
      if (!list.length) {
        return NextResponse.json({ error: 'Institution not found.' }, { status: 404 });
      }
      if (!rbac.locationIds.has(list[0].location_id)) {
        return NextResponse.json(
          { error: 'You can only update schools inside your assigned locations.' },
          { status: 403 }
        );
      }
    }

    const effectiveClosedBy =
      status === 'Closed'
        ? auth.session.role === 'staff'
          ? auth.session.sub
          : (closedByStaffId ?? null)
        : null;
    await pool.execute(
      `UPDATE institutions
       SET status = ?, closed_by_staff_id = ?, closed_at = ?
       WHERE id = ?`,
      [
        status,
        effectiveClosedBy,
        status === 'Closed' ? (closedAt ?? null) : null,
        id,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL institutions PATCH error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to update institution status.' }, { status: 500 });
  }
}
