'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type AuthRole = 'admin' | 'staff';

export interface AuthUser {
  id: string;
  role: AuthRole;
  email: string;
  name: string;
}

export interface AuthStatus {
  adminNeedsSetup: boolean;
  dbConfigured: boolean;
  envAdminConfigured: boolean;
  defaultAdminEmail: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  authStatus: AuthStatus | null;
  loadingStatus: boolean;
  loadingSession: boolean;
  refreshStatus: () => Promise<void>;
  login: (role: AuthRole, email: string, password: string) => Promise<AuthResult>;
  setupAdmin: (email: string, password: string) => Promise<AuthResult>;
  logout: () => void;
}

const DEFAULT_AUTH_STATUS: AuthStatus = {
  adminNeedsSetup: false,
  dbConfigured: false,
  envAdminConfigured: false,
  defaultAdminEmail: 'admin@netsfield.in',
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Sessions persist across reloads via HttpOnly server-verified cookies; never stored in localStorage/sessionStorage.
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [loadingSession, setLoadingSession] = useState<boolean>(true);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.ok) {
        const json = (await res.json()) as AuthStatus;
        setAuthStatus(json);
      } else {
        setAuthStatus(DEFAULT_AUTH_STATUS);
      }
    } catch {
      setAuthStatus(DEFAULT_AUTH_STATUS);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrateAuth() {
      const statusPromise = fetch('/api/auth/status', {
        cache: 'no-store',
        credentials: 'include',
      })
        .then(async (res) => (res.ok ? ((await res.json()) as AuthStatus) : DEFAULT_AUTH_STATUS))
        .catch(() => DEFAULT_AUTH_STATUS);

      const sessionPromise = fetch('/api/auth/me', {
        cache: 'no-store',
        credentials: 'include',
      })
        .then(async (res) => {
          if (!res.ok) return null;
          const json = (await res.json()) as { user?: AuthUser };
          return json.user ?? null;
        })
        .catch(() => null);

      const [nextStatus, nextUser] = await Promise.all([statusPromise, sessionPromise]);
      if (cancelled) return;
      setAuthStatus(nextStatus);
      setUser(nextUser);
      setLoadingStatus(false);
      setLoadingSession(false);
    }

    void hydrateAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (role: AuthRole, email: string, password: string): Promise<AuthResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ role, email: email.trim(), password }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !json.user) {
          return { ok: false, error: json.error || 'Invalid email or password.' };
        }
        setToken(json.token ?? null);
        setUser(json.user);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to reach sign-in server. Please try again.' };
      }
    },
    []
  );

  const setupAdmin = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !json.user) {
        if (res.status === 409) {
          await refreshStatus();
        }
        return { ok: false, error: json.error || 'Could not complete admin setup.' };
      }
      setAuthStatus((prev) => (prev ? { ...prev, adminNeedsSetup: false } : prev));
      setToken(json.token ?? null);
      setUser(json.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach setup server. Please try again.' };
    }
  }, [refreshStatus]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    void fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    })
      .catch(() => undefined)
      .finally(() => {
        void refreshStatus();
      });
  }, [refreshStatus]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      authStatus,
      loadingStatus,
      loadingSession,
      refreshStatus,
      login,
      setupAdmin,
      logout,
    }),
    [token, user, authStatus, loadingStatus, loadingSession, refreshStatus, login, setupAdmin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
