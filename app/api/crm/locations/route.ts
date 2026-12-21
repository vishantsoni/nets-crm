import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured, parseJsonArray } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import type { RowDataPacket } from 'mysql2/promise';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const addLocationSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  city: z.string().trim().min(1).max(120),
  zoneCode: z.string().trim().min(1).max(40),
});

const assignStaffSchema = z.object({
  locationId: z.string().min(1).max(64),
  staffIds: z.array(z.string().min(1).max(64)).max(200),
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

  const parsed = addLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid location payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const loc = parsed.data;
    await pool.execute(
      `INSERT INTO locations (id, name, city, zone_code)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), city = VALUES(city), zone_code = VALUES(zone_code)`,
      [loc.id, loc.name, loc.city, loc.zoneCode.toUpperCase()]
    );
    return NextResponse.json({ ok: true, id: loc.id });
  } catch (err) {
    console.error('MySQL locations POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save location.' }, { status: 500 });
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

  const parsed = assignStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid staff assignment payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const { locationId, staffIds } = parsed.data;
    const targetSet = new Set(staffIds);

    const [rows] = await pool.execute<RowDataPacket[]>('SELECT id, location_ids FROM staff');
    for (const row of rows) {
      const staffId = String(row.id);
      const current = parseJsonArray<string>(row.location_ids, []);
      const hasIt = current.includes(locationId);
      const shouldHave = targetSet.has(staffId);
      if (shouldHave && !hasIt) {
        const updated = [...current, locationId];
        await pool.execute('UPDATE staff SET location_ids = ? WHERE id = ?', [
          JSON.stringify(updated),
          staffId,
        ]);
      } else if (!shouldHave && hasIt) {
        const updated = current.filter((id) => id !== locationId);
        await pool.execute('UPDATE staff SET location_ids = ? WHERE id = ?', [
          JSON.stringify(updated),
          staffId,
        ]);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL locations PATCH error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to update staff assignment.' }, { status: 500 });
  }
}
