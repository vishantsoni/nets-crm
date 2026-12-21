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
  refreshStatus: () => Promise<void>;
  login: (role: AuthRole, email: string, password: string) => Promise<AuthResult>;
  setupAdmin: (email: string, password: string) => Promise<AuthResult>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep authentication tokens strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as AuthStatus;
        setAuthStatus(json);
      } else {
        setAuthStatus({
          adminNeedsSetup: false,
          dbConfigured: false,
          envAdminConfigured: false,
          defaultAdminEmail: 'admin@netsfield.in',
        });
      }
    } catch {
      setAuthStatus({
        adminNeedsSetup: false,
        dbConfigured: false,
        envAdminConfigured: false,
        defaultAdminEmail: 'admin@netsfield.in',
      });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadInitialStatus() {
      try {
        const res = await fetch('/api/auth/status', { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          const json = (await res.json()) as AuthStatus;
          setAuthStatus(json);
        } else {
          setAuthStatus({
            adminNeedsSetup: false,
            dbConfigured: false,
            envAdminConfigured: false,
            defaultAdminEmail: 'admin@netsfield.in',
          });
        }
      } catch {
        if (!cancelled) {
          setAuthStatus({
            adminNeedsSetup: false,
            dbConfigured: false,
            envAdminConfigured: false,
            defaultAdminEmail: 'admin@netsfield.in',
          });
        }
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    }
    void loadInitialStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (role: AuthRole, email: string, password: string): Promise<AuthResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role, email: email.trim(), password }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !json.token || !json.user) {
          return { ok: false, error: json.error || 'Invalid email or password.' };
        }
        setToken(json.token);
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !json.token || !json.user) {
        if (res.status === 409) {
          await refreshStatus();
        }
        return { ok: false, error: json.error || 'Could not complete admin setup.' };
      }
      setAuthStatus((prev) => (prev ? { ...prev, adminNeedsSetup: false } : prev));
      setToken(json.token);
      setUser(json.user);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach setup server. Please try again.' };
    }
  }, [refreshStatus]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    void refreshStatus();
  }, [refreshStatus]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      authStatus,
      loadingStatus,
      refreshStatus,
      login,
      setupAdmin,
      logout,
    }),
    [token, user, authStatus, loadingStatus, refreshStatus, login, setupAdmin, logout]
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
