import { NextResponse } from 'next/server';
import { isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { loadAllCrmData } from '@/lib/mysql-repo';
import { requireAuth } from '@/lib/auth';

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
    const payload = await loadAllCrmData();
    const sanitizedData =
      auth.session.role === 'staff'
        ? {
            ...payload,
            staff: payload.staff.map((s) =>
              s.id === auth.session.sub ? s : { ...s, phone: '', email: '' }
            ),
          }
        : payload;
    return NextResponse.json({ configured: true, connected: true, data: sanitizedData });
  } catch (err) {
    console.error('MySQL bootstrap error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json(
      { configured: true, connected: false, error: 'Could not connect to MySQL database.' },
      { status: 502 }
    );
  }
}
