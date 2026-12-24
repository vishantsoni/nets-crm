import crypto from 'crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';
import { getMysqlPool, isMysqlConfigured } from './mysql';
import { ensureMysqlSchema } from './mysql-schema';
import { INITIAL_STAFF } from './seed';

export type AuthRole = 'admin' | 'staff';

export interface AuthSession {
  sub: string;
  role: AuthRole;
  email: string;
  name: string;
  exp: number;
}

export interface AuthUser {
  id: string;
  role: AuthRole;
  email: string;
  name: string;
}

interface StoredCredential {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  active: boolean;
}

declare global {
  var __netsSessionSecret: string | undefined;
  var __netsAdminCredential: { email: string; passwordHash: string } | undefined;
  var __netsMemoryStaffCreds: Map<string, StoredCredential> | undefined;
}

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_TTL_SECONDS = 24 * 60 * 60;
export const SESSION_COOKIE_NAME = 'nets_session';
const DEFAULT_ADMIN_EMAIL = 'admin@netsfield.in';

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }
  if (!globalThis.__netsSessionSecret) {
    globalThis.__netsSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__netsSessionSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuf.length);
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function safeStringEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createAuthToken(user: AuthUser): string {
  const payload: AuthSession = {
    sub: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string): AuthSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<AuthSession>;
    if (
      typeof decoded.sub !== 'string' ||
      !decoded.sub ||
      (decoded.role !== 'admin' && decoded.role !== 'staff') ||
      typeof decoded.email !== 'string' ||
      typeof decoded.name !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }
    if (decoded.exp <= Date.now()) return null;
    return {
      sub: decoded.sub,
      role: decoded.role,
      email: decoded.email,
      name: decoded.name,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

export function getBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') || req.headers.get('Authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

export function getCookieToken(req: Request): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === SESSION_COOKIE_NAME) {
      const value = part.slice(eqIdx + 1).trim();
      if (!value) return null;
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  const cookieValue = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${TOKEN_TTL_SECONDS}`;
  res.headers.append('Set-Cookie', cookieValue);
}

export function clearSessionCookie(res: NextResponse): void {
  const cookieValue = `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  res.headers.append('Set-Cookie', cookieValue);
}

export function isSafeCookieMutationRequest(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  // Custom header forces CORS preflight cross-origin and cannot be sent by HTML forms.
  if (req.headers.get('x-requested-with')) {
    return true;
  }
  const origin = req.headers.get('origin');
  const expectedHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(
  req: Request,
  allowedRoles?: AuthRole[]
): { ok: true; session: AuthSession } | { ok: false; response: NextResponse } {
  const bearerToken = getBearerToken(req);
  const cookieToken = bearerToken ? null : getCookieToken(req);
  const token = bearerToken || cookieToken;
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }
  if (!bearerToken && cookieToken && !isSafeCookieMutationRequest(req)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Forbidden: invalid request origin.' }, { status: 403 }),
    };
  }
  const session = verifyAuthToken(token);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 }),
    };
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Forbidden: insufficient permissions.' }, { status: 403 }),
    };
  }
  return { ok: true, session };
}

function getEnvAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
}

function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
}

async function ensureAdminAuthTable() {
  await ensureMysqlSchema();
  const pool = getMysqlPool();
  await pool.execute(
    `CREATE TABLE IF NOT EXISTS admin_auth (
      id TINYINT PRIMARY KEY,
      email VARCHAR(190) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

function getMemoryStaffCreds(): Map<string, StoredCredential> {
  if (!globalThis.__netsMemoryStaffCreds) {
    const map = new Map<string, StoredCredential>();
    for (const s of INITIAL_STAFF) {
      map.set(s.id, {
        id: s.id,
        email: s.email.trim().toLowerCase(),
        name: s.name,
        passwordHash: hashPassword(s.password || 'Password@123'),
        active: s.active,
      });
    }
    globalThis.__netsMemoryStaffCreds = map;
  }
  return globalThis.__netsMemoryStaffCreds;
}

export function upsertMemoryStaffCred(params: {
  id: string;
  email: string;
  name: string;
  password?: string;
  active: boolean;
}): { ok: true } | { ok: false; reason: 'password_required' } {
  const map = getMemoryStaffCreds();
  const existing = map.get(params.id);
  const cleanEmail = params.email.trim().toLowerCase();
  const hasNewPassword = Boolean(params.password && params.password.trim().length > 0);
  if (!existing && !hasNewPassword) {
    return { ok: false, reason: 'password_required' };
  }
  const passwordHash = hasNewPassword
    ? hashPassword(params.password!.trim())
    : existing!.passwordHash;

  map.set(params.id, {
    id: params.id,
    email: cleanEmail,
    name: params.name.trim(),
    passwordHash,
    active: params.active,
  });
  return { ok: true };
}

export function setMemoryStaffActive(id: string, active: boolean) {
  const map = getMemoryStaffCreds();
  const existing = map.get(id);
  if (existing) {
    map.set(id, { ...existing, active });
  }
}

export function clearMemoryStaffCreds() {
  globalThis.__netsMemoryStaffCreds = new Map<string, StoredCredential>();
}

export async function getAdminConfigStatus(): Promise<{
  adminNeedsSetup: boolean;
  dbConfigured: boolean;
  envAdminConfigured: boolean;
  defaultAdminEmail: string;
}> {
  const dbConfigured = isMysqlConfigured();
  const envConfigured = isEnvAdminConfigured();
  const defaultAdminEmail = getEnvAdminEmail();

  if (envConfigured) {
    return {
      adminNeedsSetup: false,
      dbConfigured,
      envAdminConfigured: true,
      defaultAdminEmail,
    };
  }

  if (dbConfigured) {
    try {
      await ensureAdminAuthTable();
      const pool = getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT email FROM admin_auth WHERE id = 1 LIMIT 1'
      );
      if (rows.length > 0) {
        return {
          adminNeedsSetup: false,
          dbConfigured: true,
          envAdminConfigured: false,
          defaultAdminEmail: String(rows[0].email || defaultAdminEmail),
        };
      }
      return {
        adminNeedsSetup: true,
        dbConfigured: true,
        envAdminConfigured: false,
        defaultAdminEmail,
      };
    } catch {
      return {
        adminNeedsSetup: !globalThis.__netsAdminCredential,
        dbConfigured: true,
        envAdminConfigured: false,
        defaultAdminEmail: globalThis.__netsAdminCredential?.email || defaultAdminEmail,
      };
    }
  }

  return {
    adminNeedsSetup: !globalThis.__netsAdminCredential,
    dbConfigured: false,
    envAdminConfigured: false,
    defaultAdminEmail: globalThis.__netsAdminCredential?.email || defaultAdminEmail,
  };
}

export async function claimAdminPassword(
  email: string,
  password: string
): Promise<{ ok: true; user: AuthUser } | { ok: false; reason: 'already_configured' | 'error' }> {
  if (isEnvAdminConfigured()) {
    return { ok: false, reason: 'already_configured' };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = hashPassword(password);

  if (isMysqlConfigured()) {
    try {
      await ensureAdminAuthTable();
      const pool = getMysqlPool();
      const [result] = await pool.execute<ResultSetHeader>(
        'INSERT IGNORE INTO admin_auth (id, email, password_hash) VALUES (1, ?, ?)',
        [normalizedEmail, passwordHash]
      );
      if (result.affectedRows === 0) {
        return { ok: false, reason: 'already_configured' };
      }
      return {
        ok: true,
        user: {
          id: 'admin-primary',
          role: 'admin',
          email: normalizedEmail,
          name: 'Admin',
        },
      };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }

  if (globalThis.__netsAdminCredential) {
    return { ok: false, reason: 'already_configured' };
  }

  globalThis.__netsAdminCredential = {
    email: normalizedEmail,
    passwordHash,
  };
  return {
    ok: true,
    user: {
      id: 'admin-primary',
      role: 'admin',
      email: normalizedEmail,
      name: 'Admin',
    },
  };
}

export async function verifyAdminLogin(email: string, password: string): Promise<AuthUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  // Environment password always overrides any claimed password hash
  if (isEnvAdminConfigured()) {
    const expectedEmail = getEnvAdminEmail();
    const expectedPassword = process.env.ADMIN_PASSWORD!;
    const emailMatches = safeStringEqual(normalizedEmail, expectedEmail);
    const passMatches = safeStringEqual(password, expectedPassword);
    if (!emailMatches || !passMatches) return null;
    return {
      id: 'admin-primary',
      role: 'admin',
      email: expectedEmail,
      name: 'Admin',
    };
  }

  if (isMysqlConfigured()) {
    try {
      await ensureAdminAuthTable();
      const pool = getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT email, password_hash FROM admin_auth WHERE id = 1 LIMIT 1'
      );
      if (rows.length === 0) return null;
      const storedEmail = String(rows[0].email || '').trim().toLowerCase();
      const storedHash = String(rows[0].password_hash || '');
      const emailMatches = safeStringEqual(normalizedEmail, storedEmail);
      const passMatches = verifyPassword(password, storedHash);
      if (!emailMatches || !passMatches) return null;
      return {
        id: 'admin-primary',
        role: 'admin',
        email: storedEmail,
        name: 'Admin',
      };
    } catch (err) {
      console.error('Admin login DB error:', err instanceof Error ? err.message : 'Unknown error');
      return null;
    }
  }

  const mem = globalThis.__netsAdminCredential;
  if (!mem) return null;
  const emailMatches = safeStringEqual(normalizedEmail, mem.email);
  const passMatches = verifyPassword(password, mem.passwordHash);
  if (!emailMatches || !passMatches) return null;
  return {
    id: 'admin-primary',
    role: 'admin',
    email: mem.email,
    name: 'Admin',
  };
}

export async function verifyStaffLogin(email: string, password: string): Promise<AuthUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (isMysqlConfigured()) {
    try {
      await ensureMysqlSchema();
      const pool = getMysqlPool();
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT id, name, email, password_hash, active FROM staff WHERE LOWER(email) = ? LIMIT 1',
        [normalizedEmail]
      );
      if (rows.length === 0) {
        // Perform a dummy scrypt computation to keep response timing consistent
        verifyPassword(password, `${'0'.repeat(32)}:${'0'.repeat(128)}`);
        return null;
      }
      const row = rows[0];
      const isActive = Number(row.active) === 1;
      const passMatches = verifyPassword(password, String(row.password_hash || ''));
      if (!isActive || !passMatches) return null;
      return {
        id: String(row.id),
        role: 'staff',
        email: String(row.email).trim().toLowerCase(),
        name: String(row.name),
      };
    } catch (err) {
      console.error('Staff login DB error:', err instanceof Error ? err.message : 'Unknown error');
      return null;
    }
  }

  const map = getMemoryStaffCreds();
  let matched: StoredCredential | undefined;
  for (const cred of map.values()) {
    if (safeStringEqual(cred.email, normalizedEmail)) {
      matched = cred;
      break;
    }
  }
  if (!matched) {
    verifyPassword(password, `${'0'.repeat(32)}:${'0'.repeat(128)}`);
    return null;
  }
  const passMatches = verifyPassword(password, matched.passwordHash);
  if (!matched.active || !passMatches) return null;
  return {
    id: matched.id,
    role: 'staff',
    email: matched.email,
    name: matched.name,
  };
}
