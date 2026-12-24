import { NextResponse } from 'next/server';
import { describeMysqlError, getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { loadAllCrmData } from '@/lib/mysql-repo';
import { requireAuth } from '@/lib/auth';
import { getStaffRbacContext } from '@/lib/rbac-server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = requireAuth(req, ['admin', 'staff']);
  if (!auth.ok) return auth.response;

  if (!isMysqlConfigured()) {
    return NextResponse.json(
      { configured: false, connected: false, error: 'MySQL environment variables are not set.' },
      { status: 503 }
    );
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const payload = await loadAllCrmData();

    if (auth.session.role === 'staff') {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      const p = rbac.permissions;
      const sanitizedData = {
        ...payload,
        staff: payload.staff.map((s) =>
          s.id === auth.session.sub || p.staff.read ? s : { ...s, phone: '', email: '' }
        ),
        institutions: p.locations.read
          ? payload.institutions.filter((i) => i.status === 'Open' && rbac.locationIds.has(i.locationId))
          : [],
        visits: p.visits.read
          ? payload.visits.filter(
              (v) => v.staffId === auth.session.sub || rbac.locationIds.has(v.locationId)
            )
          : [],
        quotations: p.quotations.read
          ? payload.quotations.filter(
              (q) =>
                !q.deletedAt &&
                (q.preparedByStaffId === auth.session.sub ||
                  (q.institutionId &&
                    payload.institutions.some(
                      (i) => i.id === q.institutionId && rbac.locationIds.has(i.locationId)
                    )))
            )
          : [],
      };
      return NextResponse.json({ configured: true, connected: true, data: sanitizedData });
    }

    return NextResponse.json({ configured: true, connected: true, data: payload });
  } catch (err) {
    const info = describeMysqlError(err);
    console.error(`MySQL bootstrap error [${info.code}]:`, err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      { configured: true, connected: false, code: info.code, error: info.message },
      { status: 502 }
    );
  }
}
