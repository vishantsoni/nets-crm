import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { bumpCounter } from '@/lib/mysql-repo';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const visitSchema = z.object({
  id: z.string().min(1).max(64),
  visitCode: z.string().min(1).max(32),
  institutionId: z.string().min(1).max(64),
  staffId: z.string().min(1).max(64),
  locationId: z.string().min(1).max(64),
  date: z.string().min(1).max(20),
  timeLabel: z.string().min(1).max(20),
  punchLat: z.number().finite().min(-90).max(90),
  punchLng: z.number().finite().min(-180).max(180),
  gpsVerified: z.boolean(),
  isOutsideMeeting: z.boolean(),
  meetingPlaceNote: z.string().max(300).optional(),
  addressOverride: z.string().max(300).optional(),
  contactPerson: z.string().max(160),
  contactMobile: z.string().max(40),
  contactDesignation: z.string().max(120),
  discussion: z.string().max(4000),
  focusProducts: z.array(z.string().max(100)).max(20),
  finalDiscussion: z.string().max(4000),
  nextVisitDate: z.string().max(20),
  orderStatus: z.enum(['no_order', 'quotation_needed', 'order_confirmed']),
  quotationId: z.string().max(64).optional(),
  orderNo: z.string().max(40).optional(),
  nextVisitNum: z.number().int().min(1).optional(),
});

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

  const parsed = visitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid visit payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const v = parsed.data;
    const effectiveStaffId = auth.session.role === 'staff' ? auth.session.sub : v.staffId;

    await pool.execute(
      `INSERT INTO visits
        (id, visit_code, institution_id, staff_id, location_id, visit_date, time_label,
         punch_lat, punch_lng, gps_verified, is_outside_meeting, meeting_place_note, address_override,
         contact_person, contact_mobile, contact_designation, discussion, focus_products, final_discussion,
         next_visit_date, order_status, quotation_id, order_no)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         discussion = VALUES(discussion),
         final_discussion = VALUES(final_discussion),
         order_status = VALUES(order_status),
         quotation_id = VALUES(quotation_id),
         order_no = VALUES(order_no)`,
      [
        v.id,
        v.visitCode,
        v.institutionId,
        effectiveStaffId,
        v.locationId,
        v.date,
        v.timeLabel,
        v.punchLat,
        v.punchLng,
        v.gpsVerified ? 1 : 0,
        v.isOutsideMeeting ? 1 : 0,
        v.meetingPlaceNote ?? null,
        v.addressOverride ?? null,
        v.contactPerson,
        v.contactMobile,
        v.contactDesignation,
        v.discussion,
        JSON.stringify(v.focusProducts),
        v.finalDiscussion,
        v.nextVisitDate,
        v.orderStatus,
        v.quotationId ?? null,
        v.orderNo ?? null,
      ]
    );

    if (typeof v.nextVisitNum === 'number') {
      await bumpCounter('nextVisitNum', v.nextVisitNum);
    }

    return NextResponse.json({ ok: true, id: v.id });
  } catch (err) {
    console.error('MySQL visits POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save visit.' }, { status: 500 });
  }
}
