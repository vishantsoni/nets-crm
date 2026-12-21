'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useCrm } from './CrmContext';
import { StaffMember } from '@/lib/types';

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
  const { locations, saveStaff, showToast } = useCrm();

  const [name, setName] = useState(editingMember?.name ?? '');
  const [phone, setPhone] = useState(editingMember?.phone ?? '+91 ');
  const [email, setEmail] = useState(editingMember?.email ?? '');
  const [password, setPassword] = useState(editingMember?.password || 'NetsField@2026');
  const [showPwd, setShowPwd] = useState(false);
  const [selectedLocs, setSelectedLocs] = useState<string[]>(
    editingMember ? editingMember.locationIds : locations.slice(0, 2).map((l) => l.id)
  );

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
    saveStaff({
      id: editingMember?.id,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      password: password || 'NetsField@2026',
      role: 'Field Sales Executive',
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
        className="w-full max-w-lg bg-surface-container-lowest min-h-screen border-l border-outline-variant shadow-xl flex flex-col justify-between"
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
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

            {/* Password & Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="staff-password" className="text-[13px] font-semibold text-on-surface">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="staff-password"
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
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
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="staff-role" className="text-[13px] font-semibold text-on-surface">
                  Role
                </label>
                <input
                  id="staff-role"
                  type="text"
                  value="Field Sales Executive"
                  readOnly
                  className="rounded-lg border border-outline-variant bg-surface-container-low text-on-surface text-[14px] px-3 py-2 cursor-default focus:outline-none"
                />
              </div>
            </div>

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
