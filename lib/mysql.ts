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
      connectTimeout: 8000,
      charset: 'utf8mb4',
      ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
    });
  }

  return globalThis.__netsMysqlPool;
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
