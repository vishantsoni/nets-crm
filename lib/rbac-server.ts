import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { AuthSession, requireAuth } from './auth';
import { getMysqlPool, isMysqlConfigured, parseJsonArray, parseJsonObject } from './mysql';
import { ensureMysqlSchema } from './mysql-schema';
import { createEmptyPermissions, normalizeRolePermissions } from './permissions';
import { PermissionAction, PermissionModuleId, RolePermissions } from './types';

export interface StaffRbacContext {
  staffId: string;
  roleId: string | null;
  roleName: string;
  locationIds: Set<string>;
  permissions: RolePermissions;
}

export async function getStaffRbacContext(
  pool: ReturnType<typeof getMysqlPool>,
  staffId: string
): Promise<StaffRbacContext | null> {
  const [staffRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, role, role_id, location_ids
     FROM staff
     WHERE id = ? AND active = 1
     LIMIT 1`,
    [staffId]
  );
  if (!staffRows.length) return null;

  const row = staffRows[0];
  const roleId = typeof row.role_id === 'string' && row.role_id.trim() ? row.role_id.trim() : null;
  const roleName = String(row.role ?? '').trim();
  const locationIds = new Set(
    parseJsonArray<string>(row.location_ids, []).filter((x): x is string => typeof x === 'string')
  );

  let rawPermissions: unknown = null;
  if (roleId) {
    const [roleRows] = await pool.execute<RowDataPacket[]>(
      `SELECT permissions FROM roles WHERE id = ? LIMIT 1`,
      [roleId]
    );
    if (roleRows.length) {
      rawPermissions = roleRows[0].permissions;
    }
  }

  if (!rawPermissions && roleName) {
    const [roleRows] = await pool.execute<RowDataPacket[]>(
      `SELECT permissions FROM roles WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1`,
      [roleName]
    );
    if (roleRows.length) {
      rawPermissions = roleRows[0].permissions;
    }
  }

  const permissions = rawPermissions
    ? normalizeRolePermissions(
        parseJsonObject<Partial<RolePermissions>>(rawPermissions, createEmptyPermissions())
      )
    : createEmptyPermissions();

  return {
    staffId,
    roleId,
    roleName,
    locationIds,
    permissions,
  };
}

export type ModuleAuthResult =
  | {
      ok: true;
      session: AuthSession;
      staffContext: StaffRbacContext | null;
      pool: ReturnType<typeof getMysqlPool>;
    }
  | { ok: false; response: NextResponse };

/**
 * Authenticates the request, checks MySQL availability, and enforces role-based
 * CRUD permissions for staff accounts. Super Admin (`role === 'admin'`) always passes.
 */
export async function requireModuleAccess(
  req: Request,
  moduleId: PermissionModuleId,
  action: PermissionAction
): Promise<ModuleAuthResult> {
  const auth = requireAuth(req, ['admin', 'staff']);
  if (!auth.ok) return { ok: false, response: auth.response };

  if (!isMysqlConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { configured: false, error: 'MySQL not configured.' },
        { status: 503 }
      ),
    };
  }

  await ensureMysqlSchema();
  const pool = getMysqlPool();

  if (auth.session.role === 'admin') {
    return { ok: true, session: auth.session, staffContext: null, pool };
  }

  const staffContext = await getStaffRbacContext(pool, auth.session.sub);
  if (!staffContext) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Active staff profile not found.' },
        { status: 403 }
      ),
    };
  }

  const allowed = Boolean(staffContext.permissions[moduleId]?.[action]);
  if (!allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Permission denied: your role does not have "${action}" access for ${moduleId}.` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, session: auth.session, staffContext, pool };
}
