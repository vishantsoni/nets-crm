'use client';

import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, ShieldCheck } from 'lucide-react';
import { useCrm } from './CrmContext';
import { StaffMember } from '@/lib/types';
import { StaffDrawer } from './StaffDrawer';

export function StaffListView() {
  const { staff, locations, toggleStaffActive, setAdminView, can } = useCrm();
  const canAddStaff = can('staff', 'add');
  const canEditStaff = can('staff', 'edit');
  const canViewRoles = can('roles', 'read');
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);

  const locMap = useMemo(() => new Map(locations.map((l) => [l.id, l])), [locations]);
  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staff;
    return staff.filter((s) => {
      const locs = s.locationIds.map((id) => locMap.get(id)?.name ?? '').join(' ');
      return `${s.name} ${s.email} ${s.phone} ${s.role} ${s.reportingDesignation ?? ''} ${locs}`.toLowerCase().includes(q);
    });
  }, [staff, search, locMap]);

  const openCreate = () => {
    setEditingMember(null);
    setDrawerOpen(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditingMember(member);
    setDrawerOpen(true);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Top Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        <div className="relative flex-1 min-w-[160px] max-w-md">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff by name, email, or location..."
            aria-label="Search staff by name, email, or location"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {canViewRoles && (
            <button
              type="button"
              onClick={() => setAdminView('roles')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Roles</span>
            </button>
          )}

          {canAddStaff && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Create Staff</span>
            </button>
          )}

          <div
            aria-label="Admin profile Arvind Kumar"
            className="hidden sm:flex w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold items-center justify-center shrink-0"
          >
            AK
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-4 sm:gap-6 flex-1 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-headline text-[22px] sm:text-[24px] leading-7 sm:leading-8 text-on-surface">
              Staff List
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
              Manage field sales executives, territory assignments, and account access
            </p>
          </div>
          <span className="text-[13px] font-semibold text-primary tabular-nums">
            {filteredStaff.length} staff member{filteredStaff.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          {filteredStaff.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center gap-3">
              <p className="text-[15px] font-semibold text-on-surface">
                {staff.length === 0 ? 'No staff accounts created yet' : 'No matching staff found'}
              </p>
              <p className="text-[13px] text-on-surface-variant max-w-sm">
                {staff.length === 0
                  ? 'Create your first Field Sales Executive account and assign them to Bengaluru East or any other location.'
                  : 'Try adjusting your search query.'}
              </p>
              {staff.length === 0 && canAddStaff && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Create Staff</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Staff Cards */}
              <div className="md:hidden divide-y divide-outline-variant">
                {filteredStaff.map((member) => (
                  <div key={member.id} className="p-4 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full text-[12px] font-semibold flex items-center justify-center shrink-0 ${
                            member.active
                              ? 'bg-primary-container text-primary'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {member.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-on-surface truncate">
                            {member.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant truncate">{member.role}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={member.active}
                        disabled={!canEditStaff}
                        onClick={() => canEditStaff && toggleStaffActive(member.id)}
                        className="inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default disabled:opacity-60 shrink-0"
                      >
                        <span
                          className={`w-9 h-5 rounded-full relative inline-flex items-center p-0.5 transition-colors ${
                            member.active ? 'bg-emerald-accent' : 'bg-surface-container'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full bg-surface-container-lowest transition-transform ${
                              member.active ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                    <p className="text-[12px] text-primary font-medium">
                      {member.reportingDesignation || 'Executive'}
                      {member.reportingManagerId && staffMap.get(member.reportingManagerId)
                        ? ` · Reports to ${staffMap.get(member.reportingManagerId)!.name}`
                        : ' · Reports to Super Admin'}
                    </p>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      {member.phone} · {member.email}
                    </p>
                    <p className="text-[12px] text-on-surface">
                      {member.locationIds.length > 0
                        ? member.locationIds
                            .map((id) => locMap.get(id)?.name)
                            .filter(Boolean)
                            .join(' · ')
                        : 'Unassigned'}
                    </p>
                    {canEditStaff && (
                      <button
                        type="button"
                        onClick={() => openEdit(member)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-primary text-[12px] font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit Account
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Staff Name
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Reporting
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Phone
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Email
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Assigned Locations
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant">
                        Status
                      </th>
                      <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {filteredStaff.map((member) => (
                      <tr key={member.id} className="hover:bg-surface transition-colors">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-9 h-9 rounded-full text-[12px] font-semibold flex items-center justify-center shrink-0 ${
                                member.active
                                  ? 'bg-primary-container text-primary'
                                  : 'bg-surface-container text-on-surface-variant'
                              }`}
                            >
                              {member.initials}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="text-[14px] font-semibold text-on-surface whitespace-nowrap">
                                {member.name}
                              </span>
                              <span className="text-[12px] text-on-surface-variant whitespace-nowrap">
                                {member.role}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-[12px] font-semibold text-primary">
                              {member.reportingDesignation || 'Executive'}
                            </span>
                            <span className="text-[11px] text-on-surface-variant">
                              {member.reportingManagerId && staffMap.get(member.reportingManagerId)
                                ? `Reports to ${staffMap.get(member.reportingManagerId)!.name}`
                                : 'Super Admin'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[12px] text-on-surface tabular-nums whitespace-nowrap">
                          {member.phone}
                        </td>
                        <td className="px-4 py-3.5 text-[13px] text-on-surface-variant whitespace-nowrap">
                          {member.email}
                        </td>
                        <td className="px-4 py-3.5 text-[13px] text-on-surface max-w-[260px]">
                          {member.locationIds.length > 0
                            ? member.locationIds
                                .map((id) => locMap.get(id)?.name)
                                .filter(Boolean)
                                .join(' · ')
                            : 'Unassigned'}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={member.active}
                            disabled={!canEditStaff}
                            aria-label={`Toggle active status for ${member.name}`}
                            onClick={() => canEditStaff && toggleStaffActive(member.id)}
                            className="inline-flex items-center gap-2 cursor-pointer disabled:cursor-default disabled:opacity-60"
                          >
                            <span
                              className={`w-10 h-5 rounded-full relative inline-flex items-center p-0.5 transition-colors ${
                                member.active ? 'bg-emerald-accent' : 'bg-surface-container'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full bg-surface-container-lowest transition-transform ${
                                  member.active ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </span>
                            <span
                              className={`text-[12px] font-semibold ${
                                member.active ? 'text-on-emerald-container' : 'text-on-surface-variant'
                              }`}
                            >
                              {member.active ? 'Active' : 'Inactive'}
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {canEditStaff ? (
                            <button
                              type="button"
                              onClick={() => openEdit(member)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          ) : (
                            <span className="text-[12px] text-on-surface-variant">View only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>

      <StaffDrawer
        open={drawerOpen}
        editingMember={editingMember}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
