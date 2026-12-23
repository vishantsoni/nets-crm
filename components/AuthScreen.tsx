'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Network,
  ShieldCheck,
  Smartphone,
  UserCog,
} from 'lucide-react';
import { AuthRole, useAuth } from './AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

export function AuthScreen() {
  const { authStatus, loadingStatus, login, setupAdmin } = useAuth();
  const [selectedRole, setSelectedRole] = useState<AuthRole>('admin');
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [staffEmail, setStaffEmail] = useState<string>('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdminSetupMode = selectedRole === 'admin' && Boolean(authStatus?.adminNeedsSetup);
  const resolvedAdminEmail =
    adminEmail || authStatus?.defaultAdminEmail || 'admin@netsfield.in';

  const switchRole = (role: AuthRole) => {
    setSelectedRole(role);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailToUse = selectedRole === 'admin' ? resolvedAdminEmail : staffEmail;
    if (!emailToUse.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    if (isAdminSetupMode) {
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter.');
        return;
      }
      setSubmitting(true);
      const res = await setupAdmin(emailToUse, password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'Could not create admin account.');
      }
      return;
    }

    setSubmitting(true);
    const res = await login(selectedRole, emailToUse, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      {/* Left Brand / Context Panel (Desktop) */}
      <aside className="hidden lg:flex lg:w-[44%] xl:w-[42%] bg-primary text-on-primary p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-on-primary/15 border border-on-primary/20 flex items-center justify-center">
            <Network className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-[16px] font-semibold leading-tight">NETS Field CRM</p>
            <p className="text-[12px] opacity-80">Field Operations & Quotation Portal</p>
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-6 max-w-md">
          <h1 className="font-display text-[36px] xl:text-[40px] leading-[1.12] tracking-tight">
            One workspace for Admin control and field visits.
          </h1>
          <p className="text-[15px] leading-relaxed opacity-85">
            Track daily school punch-ins, coordinate zone assignments across reps, and issue
            verified A4 quotations from a single sign-in screen.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-on-primary/10 border border-on-primary/15">
              <UserCog className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[13px] font-semibold">Admin Console</p>
                <p className="text-[12px] opacity-80 mt-0.5">
                  Manage staff accounts, locations, Excel imports, company settings, and reports.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-on-primary/10 border border-on-primary/15">
              <Smartphone className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[13px] font-semibold">Field Staff App</p>
                <p className="text-[12px] opacity-80 mt-0.5">
                  View assigned open schools, GPS punch-in visits, follow-up alerts, and quotations.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-[12px] opacity-70">
          Authorized access only · NETS, Meerut
        </p>
      </aside>

      {/* Right Sign-In Column */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:px-8">
        {/* Compact Mobile Brand Header */}
        <div className="lg:hidden flex items-center gap-2.5 mb-7">
          <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center">
            <Network className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-[16px] font-semibold text-on-surface leading-tight">
              NETS Field CRM
            </p>
            <p className="text-[12px] text-on-surface-variant">Admin &amp; Staff Sign In</p>
          </div>
        </div>

        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          aria-label="Sign in"
          className="w-full max-w-[420px] bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 sm:p-8 shadow-sm"
        >
          {/* Role Selector Tabs */}
          <div
            role="tablist"
            aria-label="Login role"
            className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-low border border-outline-variant mb-6"
          >
            {([
              { id: 'admin', label: 'Admin Login', icon: ShieldCheck },
              { id: 'staff', label: 'Staff Login', icon: Smartphone },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const active = selectedRole === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchRole(tab.id)}
                  className={`relative flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-role-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-primary"
                    />
                  )}
                  <Icon className="w-4 h-4 relative z-10 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {loadingStatus && selectedRole === 'admin' ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-on-surface-variant">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="text-[13px]">Checking sign-in status...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div>
                <h2 className="text-[20px] font-display text-on-surface leading-tight">
                  {isAdminSetupMode
                    ? 'Set Up Admin Account'
                    : selectedRole === 'admin'
                      ? 'Welcome back, Admin'
                      : 'Field Staff Sign In'}
                </h2>
                <p className="text-[13px] text-on-surface-variant mt-1 leading-relaxed">
                  {isAdminSetupMode
                    ? 'Create the primary administrator email and password to lock your CRM console.'
                    : selectedRole === 'admin'
                      ? 'Sign in with your administrator credentials to manage the CRM.'
                      : 'Use the email and password assigned by your administrator.'}
                </p>
              </div>

              {isAdminSetupMode && (
                <div className="rounded-lg bg-primary-container/60 border border-primary/25 px-3 py-2.5 text-[12px] text-on-primary-container">
                  First-run setup: this form permanently locks as soon as the admin account is created.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-lg bg-error-container border border-error/30 px-3 py-2.5 flex items-start gap-2 text-[12.5px] text-on-error-container"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-email"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  {selectedRole === 'admin' ? 'Admin Email' : 'Staff Email'}
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={selectedRole === 'admin' ? resolvedAdminEmail : staffEmail}
                    onChange={(e) =>
                      selectedRole === 'admin'
                        ? setAdminEmail(e.target.value)
                        : setStaffEmail(e.target.value)
                    }
                    placeholder={
                      selectedRole === 'admin' ? 'admin@netsfield.in' : 'name@netsfield.in'
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-outline-variant bg-surface text-[14px] text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-password"
                  className="text-[12px] font-semibold text-on-surface-variant"
                >
                  {isAdminSetupMode ? 'New Admin Password' : 'Password'}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isAdminSetupMode ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isAdminSetupMode ? 'At least 8 characters' : 'Enter password'}
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-outline-variant bg-surface text-[14px] text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-8 h-8 rounded-md absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isAdminSetupMode && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="auth-confirm-password"
                    className="text-[12px] font-semibold text-on-surface-variant"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-outline-variant bg-surface text-[14px] text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`mt-1 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-[14px] font-semibold cursor-pointer disabled:opacity-70 transition-opacity ${
                  selectedRole === 'staff'
                    ? 'bg-emerald-accent text-on-emerald hover:opacity-95'
                    : 'bg-primary text-on-primary hover:opacity-95'
                }`}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {isAdminSetupMode
                    ? submitting
                      ? 'Creating Admin Account...'
                      : 'Create Admin Account'
                    : selectedRole === 'admin'
                      ? submitting
                        ? 'Signing in...'
                        : 'Sign in as Admin'
                      : submitting
                        ? 'Signing in...'
                        : 'Sign in as Staff'}
                </span>
              </button>

              {selectedRole === 'staff' && (
                <p className="text-[12px] text-on-surface-variant text-center leading-relaxed pt-1">
                  Staff accounts are created and managed by your Admin in the Staff List. Contact
                  your manager if you need access or a password reset.
                </p>
              )}
            </form>
          )}

          <PWAInstallButton variant="full" />
        </motion.section>
      </main>
    </div>
  );
}
