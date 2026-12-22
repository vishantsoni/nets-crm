import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getMysqlPool, isMysqlConfigured } from '@/lib/mysql';
import { ensureMysqlSchema } from '@/lib/mysql-schema';
import { DEFAULT_COMPANY_SETTINGS } from '@/lib/seed';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const safeLogoDataUrl = z
  .string()
  .max(2_800_000)
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('data:image/png;base64,') ||
      val.startsWith('data:image/jpeg;base64,') ||
      val.startsWith('data:image/webp;base64,') ||
      val.startsWith('data:image/gif;base64,'),
    'Only PNG, JPEG, WEBP, or GIF logo images are allowed.'
  )
  .optional()
  .nullable();

const settingsSchema = z.object({
  companyName: z.string().trim().min(1).max(180),
  phone: z.string().trim().max(40),
  gstin: z.string().trim().max(32),
  address: z.string().trim().max(300),
  logoFilename: z.string().trim().max(180),
  logoDataUrl: safeLogoDataUrl,
  bankName: z.string().trim().max(120),
  bankBranch: z.string().trim().max(160),
  bankAccountNo: z.string().trim().max(64),
  bankIfsc: z.string().trim().max(32),
  defaultDispatchTime: z.string().trim().max(200),
  defaultPaymentTerms: z.string().trim().max(220),
  defaultTermsConditions: z.string().max(5000),
  lastUpdated: z.string().max(40),
  lastUpdatedBy: z.string().max(120),
  studentStreams: z
    .array(z.string().trim().min(1).max(60))
    .min(1)
    .max(30)
    .optional(),
  visitFieldRules: z
    .object({
      requirePrincipal: z.boolean(),
      requireCoreHods: z.boolean(),
      requireOtherHod: z.boolean(),
      requireStreams: z.boolean(),
    })
    .optional(),
});

export async function PUT(req: Request) {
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

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid company settings payload.' }, { status: 400 });
  }

  try {
    await ensureMysqlSchema();
    const pool = getMysqlPool();
    const s = parsed.data;
    const lockedNote = DEFAULT_COMPANY_SETTINGS.mandatoryPaymentNote;

    const streams =
      s.studentStreams && s.studentStreams.length > 0
        ? Array.from(new Set(s.studentStreams.map((x) => x.trim()).filter(Boolean)))
        : DEFAULT_COMPANY_SETTINGS.studentStreams;
    const rules = s.visitFieldRules ?? DEFAULT_COMPANY_SETTINGS.visitFieldRules;

    await pool.execute(
      `INSERT INTO company_settings
        (id, company_name, phone, gstin, address, logo_filename, logo_data_url,
         bank_name, bank_branch, bank_account_no, bank_ifsc, mandatory_payment_note,
         default_dispatch_time, default_payment_terms, default_terms_conditions, last_updated, last_updated_by,
         student_streams, visit_field_rules)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         company_name = VALUES(company_name),
         phone = VALUES(phone),
         gstin = VALUES(gstin),
         address = VALUES(address),
         logo_filename = VALUES(logo_filename),
         logo_data_url = VALUES(logo_data_url),
         bank_name = VALUES(bank_name),
         bank_branch = VALUES(bank_branch),
         bank_account_no = VALUES(bank_account_no),
         bank_ifsc = VALUES(bank_ifsc),
         mandatory_payment_note = VALUES(mandatory_payment_note),
         default_dispatch_time = VALUES(default_dispatch_time),
         default_payment_terms = VALUES(default_payment_terms),
         default_terms_conditions = VALUES(default_terms_conditions),
         last_updated = VALUES(last_updated),
         last_updated_by = VALUES(last_updated_by),
         student_streams = VALUES(student_streams),
         visit_field_rules = VALUES(visit_field_rules)`,
      [
        s.companyName,
        s.phone,
        s.gstin,
        s.address,
        s.logoFilename,
        s.logoDataUrl ?? null,
        s.bankName,
        s.bankBranch,
        s.bankAccountNo,
        s.bankIfsc,
        lockedNote,
        s.defaultDispatchTime,
        s.defaultPaymentTerms,
        s.defaultTermsConditions,
        s.lastUpdated,
        s.lastUpdatedBy,
        JSON.stringify(streams),
        JSON.stringify(rules),
      ]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('MySQL settings PUT error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to save company settings.' }, { status: 500 });
  }
}
