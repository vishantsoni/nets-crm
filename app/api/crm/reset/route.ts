import { NextResponse } from 'next/server';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { clearMemoryStaffCreds, requireAuth } from '@/lib/auth';
import { INITIAL_LOCATIONS } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = requireAuth(req, ['admin']);
  if (!auth.ok) return auth.response;

  // Always clear in-memory staff credential store as well
  clearMemoryStaffCreds();

  if (!isMysqlConfigured()) {
    return NextResponse.json({
      ok: true,
      mysqlFlushed: false,
      locations: INITIAL_LOCATIONS,
    });
  }

  let connection;
  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    connection = await pool.getConnection();
    await connection.beginTransaction();

    await connection.execute('DELETE FROM visits');
    await connection.execute('DELETE FROM quotations');
    await connection.execute('DELETE FROM institutions');
    await connection.execute('DELETE FROM staff');
    await connection.execute('DELETE FROM locations');

    for (const loc of INITIAL_LOCATIONS) {
      await connection.execute(
        'INSERT INTO locations (id, name, city, zone_code) VALUES (?, ?, ?, ?)',
        [loc.id, loc.name, loc.city, loc.zoneCode]
      );
    }

    const resetCounters: Array<[string, number]> = [
      ['nextQuoteNum', 1001],
      ['nextOrderNum', 1001],
      ['nextVisitNum', 1001],
    ];
    for (const [name, value] of resetCounters) {
      await connection.execute(
        `INSERT INTO app_counters (name, value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE value = VALUES(value)`,
        [name, value]
      );
    }

    await connection.commit();
    return NextResponse.json({
      ok: true,
      mysqlFlushed: true,
      locations: INITIAL_LOCATIONS,
    });
  } catch (err) {
    if (connection) {
      await connection.rollback().catch(() => undefined);
    }
    console.error('MySQL reset error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      { error: 'Failed to flush database records.' },
      { status: 500 }
    );
  } finally {
    connection?.release();
  }
}
