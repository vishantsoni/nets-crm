'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useCrm } from './CrmContext';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  REPORTING_DESIGNATIONS,
  ReportingDesignation,
  StaffMember,
} from '@/lib/types';

interface StaffDrawerProps {
  open: boolean;
  editingMember: StaffMember | null;
  onClose: () => void;
}

export function StaffDrawer({ open, editingMember, onClose }: StaffDrawerProps) {
  if (!open) return null;
  return (
    <StaffDrawerForm
      key={editingMember?.id ?? 'new'}
      editingMember={editingMember}
      onClose={onClose}
    />
  );
}

function StaffDrawerForm({
  editingMember,
  onClose,
}: {
  editingMember: StaffMember | null;
  onClose: () => void;
}) {
  const { roles, staff, locations, saveStaff, setAdminView, showToast } = useCrm();

  const initialRole =
    (editingMember?.roleId
      ? roles.find((r) => r.id === editingMember.roleId)
      : roles.find((r) => r.name.toLowerCase() === (editingMember?.role ?? '').toLowerCase())) ??
    roles.find((r) => r.defaultDesignation === 'Executive') ??
    roles[0];

  const [name, setName] = useState(editingMember?.name ?? '');
  const [phone, setPhone] = useState(editingMember?.phone ?? '+91 ');
  const [email, setEmail] = useState(editingMember?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRole?.id ?? '');
  const [reportingDesignation, setReportingDesignation] = useState<ReportingDesignation>(
    editingMember?.reportingDesignation ?? initialRole?.defaultDesignation ?? 'Executive'
  );
  const [reportingManagerId, setReportingManagerId] = useState<string>(
    editingMember?.reportingManagerId ?? ''
  );
  const [selectedLocs, setSelectedLocs] = useState<string[]>(
    editingMember ? editingMember.locationIds : []
  );

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? initialRole;
  const managerOptions = staff.filter((s) => s.id !== editingMember?.id);

  const handleRoleChange = (nextRoleId: string) => {
    setSelectedRoleId(nextRoleId);
    const matched = roles.find((r) => r.id === nextRoleId);
    if (matched) {
      setReportingDesignation(matched.defaultDesignation);
    }
  };

  const toggleLoc = (id: string) => {
    setSelectedLocs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      showToast('Please enter staff name and email address.', 'warning');
      return;
    }
    const trimmedPassword = password.trim();
    if (!editingMember && trimmedPassword.length < 6) {
      showToast('Please set a password of at least 6 characters for this new staff account.', 'warning');
      return;
    }
    if (editingMember && trimmedPassword.length > 0 && trimmedPassword.length < 6) {
      showToast('New password must be at least 6 characters long.', 'warning');
      return;
    }
    saveStaff({
      id: editingMember?.id,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      password: trimmedPassword || undefined,
      role: selectedRole?.name ?? editingMember?.role ?? 'Field Sales Executive',
      roleId: selectedRole?.id,
      reportingDesignation,
      reportingManagerId: reportingManagerId || undefined,
      locationIds: selectedLocs,
      active: editingMember ? editingMember.active : true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 bg-on-surface/40 flex justify-end">
      <div className="flex-1" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-staff-heading"
        className="w-full max-w-lg bg-surface-container-lowest h-dvh max-h-dvh border-l border-outline-variant shadow-xl flex flex-col overflow-hidden"
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
            <div>
              <h2
                id="create-staff-heading"
                className="font-headline text-[20px] leading-7 text-on-surface"
              >
                {editingMember ? 'Edit Staff' : 'Create Staff'}
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Provision field sales credentials and assign school territories
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Create Staff drawer"
              className="w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <form id="staff-drawer-form" onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-name" className="text-[13px] font-semibold text-on-surface">
                Name
              </label>
              <input
                id="staff-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Meera Krishnan"
                className="rounded-lg border border-outline-variant bg-surface text-on-surface text-[14px] px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                required
              />
            </div>

            {/* Phone & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="staff-phone" className="text-[13px] font-semibold text-on-surface">
                  Phone
                </label>
                <input
                  id="staff-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 77812"
                  className="rounded-lg border border-outline-variant bg-surface text-on-surface font-mono text-[12px] px-3 py-2.5 tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="staff-email" className="text-[13px] font-semibold text-on-surface">
                  Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="meera.k@netsfield.in"
                  className="rounded-lg border border-outline-variant bg-surface text-on-surface text-[14px] px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="staff-password" className="text-[13px] font-semibold text-on-surface">
                {editingMember ? 'Reset Password (optional)' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={!editingMember}
                  placeholder={
                    editingMember ? 'Leave blank to keep current' : 'Minimum 6 characters'
                  }
                  className="w-full rounded-lg border border-outline-variant bg-surface text-on-surface font-mono text-[12px] pl-3 pr-9 py-2.5 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {editingMember && (
                <span className="text-[11px] text-on-surface-variant">
                  Leave empty to keep the staff member&apos;s existing login password.
                </span>
              )}
            </div>

            {/* Role & Reporting Designation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="staff-role" className="text-[13px] font-semibold text-on-surface">
                    Role
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setAdminView('roles');
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Manage Roles
                  </button>
                </div>
                <select
                  id="staff-role"
                  value={selectedRoleId}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface text-on-surface text-[14px] px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="staff-reporting-designation"
                  className="text-[13px] font-semibold text-on-surface"
                >
                  Reporting Designation
                </label>
                <select
                  id="staff-reporting-designation"
                  value={reportingDesignation}
                  onChange={(e) =>
                    setReportingDesignation(e.target.value as ReportingDesignation)
                  }
                  className="rounded-lg border border-outline-variant bg-surface text-on-surface text-[14px] px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {REPORTING_DESIGNATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Optional Reports To (Manager) */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="staff-reporting-manager"
                className="text-[13px] font-semibold text-on-surface"
              >
                Reports To (optional)
              </label>
              <select
                id="staff-reporting-manager"
                value={reportingManagerId}
                onChange={(e) => setReportingManagerId(e.target.value)}
                className="rounded-lg border border-outline-variant bg-surface text-on-surface text-[14px] px-3 py-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Direct to Super Admin</option>
                {managerOptions.map((mgr) => (
                  <option key={mgr.id} value={mgr.id}>
                    {mgr.name} ({mgr.reportingDesignation || mgr.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Role Permissions Snapshot */}
            {selectedRole && (
              <div className="rounded-xl border border-outline-variant bg-surface p-3 flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface">
                  Access Preview: {selectedRole.name}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PERMISSION_MODULES.map((mod) => {
                    const row = selectedRole.permissions[mod.id];
                    const enabled = PERMISSION_ACTIONS.filter((a) => row?.[a]).map((a) =>
                      a.toUpperCase()[0]
                    );
                    if (enabled.length === 0) return null;
                    return (
                      <span
                        key={mod.id}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface-variant"
                      >
                        <strong className="text-on-surface">{mod.label.split(' ')[0]}:</strong>{' '}
                        {enabled.join('/')}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multi-select Location Assignment */}
            <fieldset className="flex flex-col gap-2.5 pt-1">
              <div className="flex items-center justify-between">
                <legend className="text-[13px] font-semibold text-on-surface">
                  Location Assignment
                </legend>
                <span className="text-[12px] font-semibold text-primary tabular-nums">
                  {selectedLocs.length} selected
                </span>
              </div>

              {/* Selected removable tags */}
              {selectedLocs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-lg border border-outline-variant bg-surface">
                  {selectedLocs.map((id) => {
                    const loc = locations.find((l) => l.id === id);
                    if (!loc) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => toggleLoc(id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-on-primary text-[12px] font-semibold cursor-pointer hover:opacity-90"
                      >
                        <span>{loc.name}</span>
                        <X className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Checkbox Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {locations.map((loc) => {
                  const checked = selectedLocs.includes(loc.id);
                  return (
                    <label
                      key={loc.id}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLoc(loc.id)}
                        className="rounded text-primary focus:ring-primary accent-primary"
                      />
                      <span className="text-[13px] font-medium truncate">{loc.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </form>
        </div>

        <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="staff-drawer-form"
            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
          >
            {editingMember ? 'Save Changes' : 'Create Staff Account'}
          </button>
        </footer>
      </section>
    </div>
  );
}
