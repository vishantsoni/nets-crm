'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import {
  CustomRole,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  PermissionAction,
  PermissionModuleId,
  REPORTING_DESIGNATIONS,
  ReportingDesignation,
  RolePermissions,
} from '@/lib/types';
import {
  countEnabledPermissions,
  createEmptyPermissions,
  normalizeRolePermissions,
} from '@/lib/permissions';

const ACTION_LABELS: Record<PermissionAction, string> = {
  read: 'Read',
  add: 'Add',
  edit: 'Edit',
  delete: 'Delete',
};

export function RolesPermissionsView() {
  const { roles, staff, saveRole, deleteRole, showToast, can } = useCrm();
  const canAddRole = can('roles', 'add');
  const canEditRole = can('roles', 'edit');
  const canDeleteRole = can('roles', 'delete');

  const [selectedRoleId, setSelectedRoleId] = useState<string>(roles[0]?.id ?? '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<CustomRole | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomRole | null>(null);

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null,
    [roles, selectedRoleId]
  );

  const assignedCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const member of staff) {
      if (member.roleId) {
        map.set(member.roleId, (map.get(member.roleId) ?? 0) + 1);
      } else {
        const matched = roles.find(
          (r) => r.name.trim().toLowerCase() === member.role.trim().toLowerCase()
        );
        if (matched) {
          map.set(matched.id, (map.get(matched.id) ?? 0) + 1);
        }
      }
    }
    return map;
  }, [staff, roles]);

  const openCreateModal = () => {
    setEditingRole(null);
    setModalOpen(true);
  };

  const openEditModal = (role: CustomRole) => {
    setEditingRole(role);
    setModalOpen(true);
  };

  const handleToggleCell = (moduleId: PermissionModuleId, action: PermissionAction) => {
    if (!activeRole) return;
    const currentRow = activeRole.permissions[moduleId] ?? {
      read: false,
      add: false,
      edit: false,
      delete: false,
    };
    const nextValue = !currentRow[action];
    const updatedRow = { ...currentRow, [action]: nextValue };
    // Enabling add/edit/delete automatically enables read for clarity
    if (nextValue && action !== 'read') {
      updatedRow.read = true;
    }
    // Disabling read clears write permissions on that module
    if (!nextValue && action === 'read') {
      updatedRow.add = false;
      updatedRow.edit = false;
      updatedRow.delete = false;
    }
    saveRole({
      ...activeRole,
      permissions: {
        ...activeRole.permissions,
        [moduleId]: updatedRow,
      },
    });
  };

  const handleToggleRowAll = (moduleId: PermissionModuleId) => {
    if (!activeRole) return;
    const currentRow = activeRole.permissions[moduleId];
    const allEnabled = PERMISSION_ACTIONS.every((a) => currentRow?.[a]);
    const nextVal = !allEnabled;
    saveRole({
      ...activeRole,
      permissions: {
        ...activeRole.permissions,
        [moduleId]: {
          read: nextVal,
          add: nextVal,
          edit: nextVal,
          delete: nextVal,
        },
      },
    });
  };

  const handleSetAllPermissions = (enabled: boolean) => {
    if (!activeRole) return;
    const nextPerms: RolePermissions = createEmptyPermissions();
    for (const mod of PERMISSION_MODULES) {
      nextPerms[mod.id] = {
        read: enabled,
        add: enabled,
        edit: enabled,
        delete: enabled,
      };
    }
    saveRole({
      ...activeRole,
      permissions: nextPerms,
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const res = deleteRole(deleteTarget.id);
    if (res.ok) {
      if (selectedRoleId === deleteTarget.id) {
        const next = roles.find((r) => r.id !== deleteTarget.id);
        setSelectedRoleId(next?.id ?? '');
      }
      setDeleteTarget(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Sticky Top Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="font-headline text-[19px] sm:text-[21px] leading-tight text-on-surface truncate">
              Roles &amp; Permissions
            </h1>
            <p className="text-[12px] text-on-surface-variant truncate">
              Super Admin access matrix — Read, Add, Edit, Delete &amp; Reporting Designation
            </p>
          </div>
        </div>

        {canAddRole && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Create Role</span>
          </button>
        )}
      </header>

      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-6 flex-1 min-w-0 max-w-6xl">
        {/* Role Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {roles.map((role) => {
            const selected = activeRole?.id === role.id;
            const summary = countEnabledPermissions(role.permissions);
            const count = assignedCountMap.get(role.id) ?? 0;
            return (
              <div
                key={role.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedRoleId(role.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedRoleId(role.id);
                  }
                }}
                className={`rounded-xl border p-4 flex flex-col gap-3 transition-colors cursor-pointer text-left ${
                  selected
                    ? 'border-primary bg-primary-container/40 ring-1 ring-primary'
                    : 'border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-on-surface truncate">
                      {role.name}
                    </h2>
                    <span className="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-container-low text-primary border border-outline-variant">
                      {role.defaultDesignation}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canEditRole && (
                      <button
                        type="button"
                        onClick={() => openEditModal(role)}
                        aria-label={`Edit ${role.name}`}
                        className="w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-primary hover:border-primary/50 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDeleteRole && (
                      <button
                        type="button"
                        onClick={() => {
                          if (count > 0) {
                            showToast(
                              `Cannot delete "${role.name}" — ${count} staff assigned.`,
                              'warning'
                            );
                            return;
                          }
                          setDeleteTarget(role);
                        }}
                        aria-label={`Delete ${role.name}`}
                        className="w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {role.description && (
                  <p className="text-[12px] text-on-surface-variant line-clamp-2 leading-relaxed">
                    {role.description}
                  </p>
                )}

                <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">
                      {count} staff assigned
                    </span>
                  </span>
                  <span className="font-semibold text-primary tabular-nums">
                    {summary.totalEnabled}/{summary.maxTotal} perms
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Role CRUD Permission Matrix */}
        {activeRole ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  Permission Matrix — {activeRole.name}
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  Toggle Read, Add, Edit, and Delete rights per module. Changes save immediately.
                </p>
              </div>
              {canEditRole && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetAllPermissions(true)}
                    className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer"
                  >
                    Allow All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllPermissions(false)}
                    className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface-variant text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-5 py-3 text-[12px] font-semibold text-on-surface-variant">
                      Module
                    </th>
                    {PERMISSION_ACTIONS.map((action) => (
                      <th
                        key={action}
                        className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant text-center w-24"
                      >
                        {ACTION_LABELS[action]}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-variant text-center w-24">
                      Full
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {PERMISSION_MODULES.map((mod) => {
                    const row = activeRole.permissions[mod.id] ?? {
                      read: false,
                      add: false,
                      edit: false,
                      delete: false,
                    };
                    const allChecked = PERMISSION_ACTIONS.every((a) => row[a]);
                    return (
                      <tr key={mod.id} className="hover:bg-surface/60 transition-colors">
                        <td className="px-5 py-3.5 text-[13px] font-semibold text-on-surface whitespace-nowrap">
                          {mod.label}
                        </td>
                        {PERMISSION_ACTIONS.map((action) => {
                          const checked = Boolean(row[action]);
                          return (
                            <td key={action} className="px-4 py-3.5 text-center">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                disabled={!canEditRole}
                                aria-label={`${mod.label} ${ACTION_LABELS[action]}`}
                                onClick={() => canEditRole && handleToggleCell(mod.id, action)}
                                className={`w-6 h-6 rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer disabled:cursor-default disabled:opacity-70 ${
                                  checked
                                    ? action === 'delete'
                                      ? 'bg-error border-error text-on-error'
                                      : 'bg-primary border-primary text-on-primary'
                                    : 'bg-surface border-outline-variant hover:border-primary/60'
                                }`}
                              >
                                {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            disabled={!canEditRole}
                            onClick={() => canEditRole && handleToggleRowAll(mod.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer disabled:cursor-default disabled:opacity-60 transition-colors ${
                              allChecked
                                ? 'bg-emerald-container border-emerald-accent/40 text-on-emerald-container'
                                : 'bg-surface border-outline-variant text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            {allChecked ? 'All On' : 'Toggle'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-10 text-center flex flex-col items-center gap-3">
            <p className="text-[15px] font-semibold text-on-surface">No roles configured</p>
            <p className="text-[13px] text-on-surface-variant">
              Create your first custom role and define Read, Add, Edit, Delete permissions.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Role</span>
            </button>
          </div>
        )}
      </main>

      {/* Create / Edit Role Modal */}
      {modalOpen && (
        <RoleFormModal
          key={editingRole?.id ?? 'new-role'}
          editingRole={editingRole}
          existingNames={roles
            .filter((r) => r.id !== editingRole?.id)
            .map((r) => r.name.trim().toLowerCase())}
          onClose={() => setModalOpen(false)}
          onSave={(payload) => {
            const saved = saveRole(payload);
            setSelectedRoleId(saved.id);
            setModalOpen(false);
          }}
        />
      )}

      {/* Delete Role Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-role-title"
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl p-6 flex flex-col gap-4"
          >
            <h3 id="delete-role-title" className="font-headline text-[19px] text-on-surface">
              Delete role &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="text-[13px] text-on-surface-variant">
              This will permanently remove the role definition and its permission rules.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-[13px] font-semibold hover:opacity-95 cursor-pointer"
              >
                Delete Role
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function RoleFormModal({
  editingRole,
  existingNames,
  onClose,
  onSave,
}: {
  editingRole: CustomRole | null;
  existingNames: string[];
  onClose: () => void;
  onSave: (role: Omit<CustomRole, 'id'> & { id?: string }) => void;
}) {
  const [name, setName] = useState(editingRole?.name ?? '');
  const [description, setDescription] = useState(editingRole?.description ?? '');
  const [defaultDesignation, setDefaultDesignation] = useState<ReportingDesignation>(
    editingRole?.defaultDesignation ?? 'Executive'
  );
  const [permissions, setPermissions] = useState<RolePermissions>(() =>
    editingRole ? normalizeRolePermissions(editingRole.permissions) : createEmptyPermissions()
  );
  const [error, setError] = useState<string | null>(null);

  const togglePerm = (moduleId: PermissionModuleId, action: PermissionAction) => {
    setPermissions((prev) => {
      const row = { ...prev[moduleId] };
      const nextVal = !row[action];
      row[action] = nextVal;
      if (nextVal && action !== 'read') row.read = true;
      if (!nextVal && action === 'read') {
        row.add = false;
        row.edit = false;
        row.delete = false;
      }
      return { ...prev, [moduleId]: row };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Please enter a role name.');
      return;
    }
    if (existingNames.includes(clean.toLowerCase())) {
      setError('A role with this name already exists.');
      return;
    }
    onSave({
      id: editingRole?.id,
      name: clean,
      description: description.trim(),
      defaultDesignation,
      isSystem: editingRole?.isSystem ?? false,
      permissions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-3 sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-modal-title"
        className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <header className="shrink-0 px-5 sm:px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
          <div>
            <h2 id="role-modal-title" className="font-headline text-[20px] text-on-surface">
              {editingRole ? 'Edit Role' : 'Create Custom Role'}
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Define role name, default reporting designation, and Read/Add/Edit/Delete access
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close role dialog"
            className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 flex flex-col gap-4">
            {error && (
              <div className="shrink-0 rounded-lg bg-error-container border border-error/30 px-3 py-2 text-[12.5px] text-on-error-container">
                {error}
              </div>
            )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="role-name" className="text-[13px] font-semibold text-on-surface">
                Role Name
              </label>
              <input
                id="role-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. Regional Manager, Back Office"
                required
                className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="role-designation"
                className="text-[13px] font-semibold text-on-surface"
              >
                Default Reporting Designation
              </label>
              <select
                id="role-designation"
                value={defaultDesignation}
                onChange={(e) => setDefaultDesignation(e.target.value as ReportingDesignation)}
                className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {REPORTING_DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="role-desc" className="text-[13px] font-semibold text-on-surface">
              Description (optional)
            </label>
            <input
              id="role-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of responsibilities"
              className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

            <div className="shrink-0 border border-outline-variant rounded-xl overflow-x-auto">
              <table className="w-full min-w-[440px] text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                      Module
                    </th>
                    {PERMISSION_ACTIONS.map((a) => (
                      <th
                        key={a}
                        className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant text-center"
                      >
                        {ACTION_LABELS[a]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {PERMISSION_MODULES.map((mod) => (
                    <tr key={mod.id}>
                      <td className="px-4 py-2.5 text-[13px] font-medium text-on-surface whitespace-nowrap">
                        {mod.label}
                      </td>
                      {PERMISSION_ACTIONS.map((action) => {
                        const checked = Boolean(permissions[mod.id]?.[action]);
                        return (
                          <td key={action} className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePerm(mod.id, action)}
                              aria-label={`${mod.label} ${ACTION_LABELS[action]}`}
                              className="w-4 h-4 accent-primary cursor-pointer"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <footer className="shrink-0 px-5 sm:px-6 py-4 border-t border-outline-variant bg-surface flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{editingRole ? 'Save Role' : 'Create Role'}</span>
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
