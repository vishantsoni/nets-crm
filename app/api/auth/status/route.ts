import { NextResponse } from 'next/server';
import { getAdminConfigStatus } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await getAdminConfigStatus();
  return NextResponse.json(status);
}
