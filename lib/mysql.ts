import mysql, { Pool } from 'mysql2/promise';
import crypto from 'crypto';

declare global {
  var __netsMysqlPool: Pool | undefined;
  var __netsMysqlInitialized: boolean | undefined;
}

export function isMysqlConfigured(): boolean {
  return Boolean(
    process.env.MYSQL_HOST?.trim() &&
      process.env.MYSQL_DATABASE?.trim() &&
      process.env.MYSQL_USER?.trim() &&
      process.env.MYSQL_PASSWORD
  );
}

export function getMysqlPool(): Pool {
  if (!isMysqlConfigured()) {
    throw new Error('MySQL environment variables are not configured.');
  }

  if (!globalThis.__netsMysqlPool) {
    const portRaw = Number(process.env.MYSQL_PORT || '3306');
    const port = Number.isInteger(portRaw) && portRaw > 0 && portRaw <= 65535 ? portRaw : 3306;
    const useSsl = process.env.MYSQL_SSL === 'true';

    globalThis.__netsMysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST!.trim(),
      port,
      database: process.env.MYSQL_DATABASE!.trim(),
      user: process.env.MYSQL_USER!.trim(),
      password: process.env.MYSQL_PASSWORD,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      connectTimeout: 10000,
      charset: 'utf8mb4',
      ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
    });
  }

  return globalThis.__netsMysqlPool;
}

export function describeMysqlError(err: unknown): { code: string; message: string } {
  const rawCode =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const code = /^[A-Z0-9_]{2,48}$/.test(rawCode) ? rawCode : 'UNKNOWN';

  switch (code) {
    case 'ECONNREFUSED':
      return {
        code,
        message: 'MySQL refused the connection. Check MYSQL_HOST, MYSQL_PORT, and ensure MySQL allows remote connections.',
      };
    case 'ETIMEDOUT':
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
    case 'PROTOCOL_CONNECTION_LOST':
      return {
        code,
        message: 'MySQL connection timed out. Check MYSQL_HOST/MYSQL_PORT and allowlist remote connections (Remote MySQL / firewall).',
      };
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return {
        code,
        message: 'MySQL hostname could not be resolved. Check MYSQL_HOST (domain/IP only, without http:// or mysql://).',
      };
    case 'ER_ACCESS_DENIED_ERROR':
      return {
        code,
        message: 'MySQL access denied. Verify MYSQL_USER, MYSQL_PASSWORD, and that the user has remote host access (%).',
      };
    case 'ER_BAD_DB_ERROR':
      return {
        code,
        message: 'Database not found. Verify the exact name in MYSQL_DATABASE.',
      };
    case 'ER_DBACCESS_DENIED_ERROR':
    case 'ER_TABLEACCESS_DENIED_ERROR':
    case 'ER_SPECIFIC_ACCESS_DENIED_ERROR':
      return {
        code,
        message: 'MySQL user does not have permission to create or access tables in MYSQL_DATABASE.',
      };
    case 'ER_SECURE_TRANSPORT_REQUIRED':
    case 'HANDSHAKE_SSL_ERROR':
      return {
        code,
        message: 'MySQL requires an encrypted SSL connection. Set MYSQL_SSL=true in Secrets.',
      };
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return {
        code,
        message: 'MySQL SSL certificate could not be verified. Check MYSQL_SSL setting and server certificate.',
      };
    case 'ER_UNKNOWN_COLLATION':
    case 'ER_PARSE_ERROR':
      return {
        code,
        message: 'MySQL rejected the schema query (server version or collation mismatch).',
      };
    default:
      return {
        code,
        message: `Could not connect to MySQL database (code: ${code}).`,
      };
  }
}

export function hashStaffPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function parseJsonArray<T>(value: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function parseJsonObject<T>(value: unknown, fallback: T): T {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as T;
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as T;
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}
