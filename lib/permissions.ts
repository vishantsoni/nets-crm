import {
  CrudPermissions,
  CustomRole,
  PERMISSION_MODULES,
  PermissionAction,
  PermissionModuleId,
  RolePermissions,
} from './types';

export function createEmptyPermissions(): RolePermissions {
  return PERMISSION_MODULES.reduce((acc, mod) => {
    acc[mod.id] = { read: false, add: false, edit: false, delete: false };
    return acc;
  }, {} as RolePermissions);
}

export function normalizeRolePermissions(input?: Partial<Record<PermissionModuleId, Partial<CrudPermissions>>>): RolePermissions {
  const base = createEmptyPermissions();
  if (!input || typeof input !== 'object') return base;
  for (const mod of PERMISSION_MODULES) {
    const incoming = input[mod.id];
    if (incoming && typeof incoming === 'object') {
      base[mod.id] = {
        read: Boolean(incoming.read),
        add: Boolean(incoming.add),
        edit: Boolean(incoming.edit),
        delete: Boolean(incoming.delete),
      };
    }
  }
  return base;
}

export function countEnabledPermissions(perms: RolePermissions): {
  totalEnabled: number;
  maxTotal: number;
  byAction: Record<PermissionAction, number>;
} {
  const byAction: Record<PermissionAction, number> = {
    read: 0,
    add: 0,
    edit: 0,
    delete: 0,
  };
  let totalEnabled = 0;
  for (const mod of PERMISSION_MODULES) {
    const row = perms[mod.id];
    if (!row) continue;
    for (const action of ['read', 'add', 'edit', 'delete'] as const) {
      if (row[action]) {
        byAction[action] += 1;
        totalEnabled += 1;
      }
    }
  }
  return {
    totalEnabled,
    maxTotal: PERMISSION_MODULES.length * 4,
    byAction,
  };
}

export function createFullPermissions(): RolePermissions {
  return PERMISSION_MODULES.reduce((acc, mod) => {
    acc[mod.id] = { read: true, add: true, edit: true, delete: true };
    return acc;
  }, {} as RolePermissions);
}

export function resolveStaffRole(
  roles: CustomRole[],
  member?: { roleId?: string; role?: string } | null
): CustomRole | undefined {
  if (!member) return undefined;
  if (member.roleId) {
    const byId = roles.find((r) => r.id === member.roleId);
    if (byId) return byId;
  }
  const cleanName = member.role?.trim().toLowerCase();
  if (cleanName) {
    return roles.find((r) => r.name.trim().toLowerCase() === cleanName);
  }
  return undefined;
}

export function hasAnyManagementAccess(perms: RolePermissions): boolean {
  return Boolean(
    perms.dashboard?.read ||
      perms.staff?.read ||
      perms.roles?.read ||
      perms.settings?.read
  );
}

export function hasModulePermission(
  role: CustomRole | undefined,
  moduleId: PermissionModuleId,
  action: PermissionAction
): boolean {
  if (!role) return false;
  return Boolean(role.permissions?.[moduleId]?.[action]);
}
