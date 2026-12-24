import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured, parseJsonObject } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { bumpCounter } from '@/lib/mysql-repo';
import { requireAuth } from '@/lib/auth';
import { getStaffRbacContext } from '@/lib/rbac-server';
import { CORE_HOD_SUBJECTS, VisitFieldRules } from '@/lib/types';
import { DEFAULT_COMPANY_SETTINGS } from '@/lib/seed';

export const dynamic = 'force-dynamic';

const hodSchema = z.object({
  id: z.string().min(1).max(64),
  subject: z.string().trim().max(80),
  name: z.string().trim().max(160),
  mobile: z.string().trim().max(40),
  isCore: z.boolean().optional(),
});

const streamCountSchema = z.object({
  stream: z.string().trim().min(1).max(60),
  count: z.number().finite().int().min(0).max(1_000_000),
  isCustom: z.boolean().optional(),
});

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
  nextVisitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Next Visit Plan Date is required.'),
  orderStatus: z.enum(['no_order', 'quotation_needed', 'order_confirmed']),
  quotationId: z.string().max(64).optional(),
  orderNo: z.string().max(40).optional(),
  principalName: z.string().trim().max(160).optional(),
  principalMobile: z.string().trim().max(40).optional(),
  hods: z.array(hodSchema).max(30).optional(),
  studentCounts: z.array(streamCountSchema).max(40).optional(),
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
    if (auth.session.role === 'staff') {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      if (!rbac.permissions.visits.add) {
        return NextResponse.json(
          { error: 'Permission denied: your role does not allow logging visits.' },
          { status: 403 }
        );
      }
      if (!rbac.locationIds.has(v.locationId)) {
        return NextResponse.json(
          { error: 'You can only log visits inside your assigned locations.' },
          { status: 403 }
        );
      }
    }
    const effectiveStaffId = auth.session.role === 'staff' ? auth.session.sub : v.staffId;

    const [settingsRows] = await pool.execute<RowDataPacket[]>(
      'SELECT visit_field_rules FROM company_settings WHERE id = 1 LIMIT 1'
    );
    const rules: VisitFieldRules = {
      ...DEFAULT_COMPANY_SETTINGS.visitFieldRules,
      ...parseJsonObject<Partial<VisitFieldRules>>(
        settingsRows[0]?.visit_field_rules,
        DEFAULT_COMPANY_SETTINGS.visitFieldRules
      ),
    };

    const hods = v.hods ?? [];
    const studentCounts = v.studentCounts ?? [];

    if (rules.requirePrincipal) {
      if (!v.principalName?.trim() || !v.principalMobile?.trim()) {
        return NextResponse.json(
          { error: 'Principal / Chair Person Name and Mobile No are required.' },
          { status: 400 }
        );
      }
    }

    if (rules.requireCoreHods) {
      for (const subject of CORE_HOD_SUBJECTS) {
        const entry = hods.find((h) => h.subject.toLowerCase() === subject.toLowerCase());
        if (!entry || !entry.name.trim() || !entry.mobile.trim()) {
          return NextResponse.json(
            { error: `HOD ${subject} Name and Mobile No are required.` },
            { status: 400 }
          );
        }
      }
    }

    if (rules.requireOtherHod) {
      const hasOther = hods.some(
        (h) =>
          !CORE_HOD_SUBJECTS.some((s) => s.toLowerCase() === h.subject.toLowerCase()) &&
          h.subject.trim().length > 0 &&
          h.name.trim().length > 0 &&
          h.mobile.trim().length > 0
      );
      if (!hasOther) {
        return NextResponse.json(
          { error: 'At least one Other HOD entry (Subject, Name & Mobile) is required.' },
          { status: 400 }
        );
      }
    }

    if (rules.requireStreams) {
      const totalStudents = studentCounts.reduce((sum, s) => sum + (s.count || 0), 0);
      if (totalStudents <= 0) {
        return NextResponse.json(
          { error: 'Student count (streamwise) is required.' },
          { status: 400 }
        );
      }
    }

    await pool.execute(
      `INSERT INTO visits
        (id, visit_code, institution_id, staff_id, location_id, visit_date, time_label,
         punch_lat, punch_lng, gps_verified, is_outside_meeting, meeting_place_note, address_override,
         contact_person, contact_mobile, contact_designation, discussion, focus_products, final_discussion,
         next_visit_date, order_status, quotation_id, order_no,
         principal_name, principal_mobile, hods, student_counts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         discussion = VALUES(discussion),
         final_discussion = VALUES(final_discussion),
         order_status = VALUES(order_status),
         quotation_id = VALUES(quotation_id),
         order_no = VALUES(order_no),
         principal_name = VALUES(principal_name),
         principal_mobile = VALUES(principal_mobile),
         hods = VALUES(hods),
         student_counts = VALUES(student_counts)`,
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
        v.principalName?.trim() || null,
        v.principalMobile?.trim() || null,
        JSON.stringify(hods),
        JSON.stringify(studentCounts),
      ]
    );

    // Replace any older pending follow-up dates for this same institution so duplicates never accumulate
    await pool.execute(
      `UPDATE visits SET next_visit_date = '' WHERE institution_id = ? AND id <> ?`,
      [v.institutionId, v.id]
    );

    // Keep latest collected profile synced on the parent institution
    await pool.execute(
      `UPDATE institutions
       SET principal_name = COALESCE(?, principal_name),
           principal_mobile = COALESCE(?, principal_mobile),
           hods = ?,
           student_counts = ?
       WHERE id = ?`,
      [
        v.principalName?.trim() || null,
        v.principalMobile?.trim() || null,
        JSON.stringify(hods),
        JSON.stringify(studentCounts),
        v.institutionId,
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

const followUpPatchSchema = z.object({
  institutionId: z.string().min(1).max(64),
  nextVisitDate: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/),
  visitId: z.string().min(1).max(64).optional(),
});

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

  const parsed = followUpPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid follow-up update payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const { institutionId, nextVisitDate, visitId } = parsed.data;

    const [instRows] = await pool.execute<RowDataPacket[]>(
      'SELECT location_id FROM institutions WHERE id = ? LIMIT 1',
      [institutionId]
    );
    if (instRows.length === 0) {
      return NextResponse.json({ error: 'Institution not found.' }, { status: 404 });
    }
    const instLocationId = String(instRows[0].location_id);

    if (auth.session.role === 'staff') {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      if (!rbac.permissions.visits.add && !rbac.permissions.visits.edit && !rbac.permissions.locations.edit) {
        return NextResponse.json(
          { error: 'Permission denied: your role cannot update follow-ups.' },
          { status: 403 }
        );
      }
      if (!rbac.locationIds.has(instLocationId)) {
        return NextResponse.json(
          { error: 'You can only update follow-ups for your assigned locations.' },
          { status: 403 }
        );
      }
    }

    // Clear all pending follow-ups for this school first
    await pool.execute(
      `UPDATE visits SET next_visit_date = '' WHERE institution_id = ?`,
      [institutionId]
    );

    if (nextVisitDate) {
      let targetVisitId = visitId;
      if (targetVisitId) {
        const [vRows] = await pool.execute<RowDataPacket[]>(
          'SELECT id FROM visits WHERE id = ? AND institution_id = ? LIMIT 1',
          [targetVisitId, institutionId]
        );
        if (vRows.length === 0) targetVisitId = undefined;
      }
      if (!targetVisitId) {
        const [latestRows] = await pool.execute<RowDataPacket[]>(
          'SELECT id FROM visits WHERE institution_id = ? ORDER BY visit_date DESC, created_at DESC, id DESC LIMIT 1',
          [institutionId]
        );
        targetVisitId = latestRows[0] ? String(latestRows[0].id) : undefined;
      }
      if (targetVisitId) {
        await pool.execute(
          'UPDATE visits SET next_visit_date = ? WHERE id = ? AND institution_id = ?',
          [nextVisitDate, targetVisitId, institutionId]
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL visits PATCH error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to update follow-up.' }, { status: 500 });
  }
}
