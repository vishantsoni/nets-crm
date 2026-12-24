import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { bumpCounter } from '@/lib/mysql-repo';
import { requireAuth } from '@/lib/auth';
import { getStaffRbacContext } from '@/lib/rbac-server';

export const dynamic = 'force-dynamic';

const lineItemSchema = z.object({
  id: z.string().min(1).max(64),
  description: z.string().max(400),
  hsn: z.string().max(32),
  qty: z.number().finite().min(0).max(1000000),
  unit: z.enum(['Nos', 'Pcs', 'Sets', 'Packs']),
  rate: z.number().finite().min(0).max(100000000),
  gstPercent: z.union([z.literal(0), z.literal(5), z.literal(12), z.literal(18)]),
});

const bankSnapshotSchema = z.object({
  bankName: z.string().max(120),
  branch: z.string().max(160),
  accountNo: z.string().max(64),
  ifsc: z.string().max(32),
});

const quotationSchema = z.object({
  id: z.string().min(1).max(64),
  quoteNo: z.string().min(1).max(64),
  date: z.string().max(20),
  validUntil: z.string().max(20),
  reference: z.string().max(120),
  preparedBy: z.string().max(160),
  preparedByStaffId: z.string().max(64).optional(),
  institutionId: z.string().max(64).optional(),
  visitId: z.string().max(64).optional(),
  customerName: z.string().max(220),
  customerGstin: z.string().max(32),
  customerAddress: z.string().max(300),
  customerPhone: z.string().max(40),
  customerState: z.string().max(100),
  items: z.array(lineItemSchema).max(200),
  otherCharges: z.number().finite().min(0).max(100000000),
  dispatchTime: z.string().max(200),
  paymentTerms: z.string().max(220),
  termsConditions: z.string().max(5000),
  bankSnapshot: bankSnapshotSchema,
  status: z.enum(['Draft', 'Sent', 'Order Confirmed']),
  orderNo: z.string().max(40).optional(),
  orderConfirmedAt: z.string().max(20).optional(),
  nextQuoteNum: z.number().int().min(1).optional(),
});

const convertOrderSchema = z.object({
  quotationId: z.string().min(1).max(64),
  orderNo: z.string().min(1).max(40),
  orderConfirmedAt: z.string().min(1).max(20),
  nextOrderNum: z.number().int().min(1).optional(),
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

  const parsed = quotationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid quotation payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const q = parsed.data;
    const effectiveStaffId =
      auth.session.role === 'staff' ? auth.session.sub : (q.preparedByStaffId ?? null);

    if (auth.session.role === 'staff') {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac) {
        return NextResponse.json({ error: 'Active staff profile not found.' }, { status: 403 });
      }
      const [existingRows] = await pool.execute(
        'SELECT prepared_by_staff_id FROM quotations WHERE id = ? LIMIT 1',
        [q.id]
      );
      const rows = existingRows as Array<{ prepared_by_staff_id: string | null }>;
      if (rows.length > 0) {
        if (!rbac.permissions.quotations.edit) {
          return NextResponse.json(
            { error: 'Permission denied: your role cannot edit quotations.' },
            { status: 403 }
          );
        }
        if (rows[0].prepared_by_staff_id && rows[0].prepared_by_staff_id !== auth.session.sub) {
          return NextResponse.json(
            { error: 'Forbidden: you can only edit your own quotations.' },
            { status: 403 }
          );
        }
      } else if (!rbac.permissions.quotations.add) {
        return NextResponse.json(
          { error: 'Permission denied: your role cannot create quotations.' },
          { status: 403 }
        );
      }
    }

    await pool.execute(
      `INSERT INTO quotations
        (id, quote_no, quote_date, valid_until, reference, prepared_by, prepared_by_staff_id,
         institution_id, visit_id, customer_name, customer_gstin, customer_address, customer_phone, customer_state,
         items, other_charges, dispatch_time, payment_terms, terms_conditions, bank_snapshot,
         status, order_no, order_confirmed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         quote_date = VALUES(quote_date),
         valid_until = VALUES(valid_until),
         reference = VALUES(reference),
         prepared_by = VALUES(prepared_by),
         institution_id = VALUES(institution_id),
         customer_name = VALUES(customer_name),
         customer_gstin = VALUES(customer_gstin),
         customer_address = VALUES(customer_address),
         customer_phone = VALUES(customer_phone),
         customer_state = VALUES(customer_state),
         items = VALUES(items),
         other_charges = VALUES(other_charges),
         dispatch_time = VALUES(dispatch_time),
         payment_terms = VALUES(payment_terms),
         terms_conditions = VALUES(terms_conditions),
         bank_snapshot = VALUES(bank_snapshot),
         status = VALUES(status),
         order_no = VALUES(order_no),
         order_confirmed_at = VALUES(order_confirmed_at)`,
      [
        q.id,
        q.quoteNo,
        q.date,
        q.validUntil,
        q.reference,
        q.preparedBy,
        effectiveStaffId,
        q.institutionId ?? null,
        q.visitId ?? null,
        q.customerName,
        q.customerGstin,
        q.customerAddress,
        q.customerPhone,
        q.customerState,
        JSON.stringify(q.items),
        q.otherCharges,
        q.dispatchTime,
        q.paymentTerms,
        q.termsConditions,
        JSON.stringify(q.bankSnapshot),
        q.status,
        q.orderNo ?? null,
        q.orderConfirmedAt ?? null,
      ]
    );

    if (typeof q.nextQuoteNum === 'number') {
      await bumpCounter('nextQuoteNum', q.nextQuoteNum);
    }

    return NextResponse.json({ ok: true, id: q.id });
  } catch (err) {
    console.error('MySQL quotations POST error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save quotation.' }, { status: 500 });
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

  const parsed = convertOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid order conversion payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const { quotationId, orderNo, orderConfirmedAt, nextOrderNum } = parsed.data;

    if (auth.session.role === 'staff') {
      const rbac = await getStaffRbacContext(pool, auth.session.sub);
      if (!rbac || !rbac.permissions.quotations.edit) {
        return NextResponse.json(
          { error: 'Permission denied: your role cannot convert quotations to orders.' },
          { status: 403 }
        );
      }
      const [existingRows] = await pool.execute(
        'SELECT prepared_by_staff_id FROM quotations WHERE id = ? LIMIT 1',
        [quotationId]
      );
      const rows = existingRows as Array<{ prepared_by_staff_id: string | null }>;
      if (rows.length > 0 && rows[0].prepared_by_staff_id && rows[0].prepared_by_staff_id !== auth.session.sub) {
        return NextResponse.json(
          { error: 'Forbidden: you can only convert your own quotations.' },
          { status: 403 }
        );
      }
    }

    await pool.execute(
      `UPDATE quotations
       SET status = 'Order Confirmed', order_no = ?, order_confirmed_at = ?
       WHERE id = ?`,
      [orderNo, orderConfirmedAt, quotationId]
    );

    await pool.execute(
      `UPDATE visits
       SET order_status = 'order_confirmed', order_no = ?
       WHERE quotation_id = ?`,
      [orderNo, quotationId]
    );

    if (typeof nextOrderNum === 'number') {
      await bumpCounter('nextOrderNum', nextOrderNum);
    }

    return NextResponse.json({ ok: true, orderNo });
  } catch (err) {
    console.error('MySQL quotations PATCH error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to convert quotation to order.' }, { status: 500 });
  }
}
