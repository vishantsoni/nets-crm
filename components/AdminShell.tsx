'use client';

import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  FileText,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  School,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { useAuth } from './AuthContext';
import { AdminView, PermissionModuleId } from '@/lib/types';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: AdminView;
  label: string;
  moduleId: PermissionModuleId;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard (All Report)', moduleId: 'dashboard', icon: LayoutDashboard },
  { id: 'staff-list', label: 'Staff List', moduleId: 'staff', icon: IdCard },
  { id: 'roles', label: 'Roles & Permissions', moduleId: 'roles', icon: ShieldCheck },
  { id: 'staff-report', label: 'Staff-Wise Report', moduleId: 'dashboard', icon: BarChart3 },
  { id: 'locations', label: 'Locations & Schools', moduleId: 'locations', icon: School },
  { id: 'quotations', label: 'Quotations & Orders', moduleId: 'quotations', icon: FileText },
  { id: 'settings', label: 'Company & Bank Settings', moduleId: 'settings', icon: Building2 },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { adminView, setAdminView, setAppMode, setStaffView, staff, can, isAdminAuth, currentRole } = useCrm();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = React.useMemo(
    () => NAV_ITEMS.filter((item) => can(item.moduleId, 'read')),
    [can]
  );

  // Redirect to first permitted view when a staff user opens Management Console
  React.useEffect(() => {
    const viewModuleMap: Record<AdminView, PermissionModuleId> = {
      dashboard: 'dashboard',
      'staff-list': 'staff',
      roles: 'roles',
      'staff-report': 'dashboard',
      locations: 'locations',
      quotations: 'quotations',
      'quotation-editor': 'quotations',
      'quotation-preview': 'quotations',
      settings: 'settings',
    };
    const requiredMod = viewModuleMap[adminView];
    if (!can(requiredMod, 'read') && visibleNavItems.length > 0) {
      setAdminView(visibleNavItems[0].id);
    }
  }, [adminView, can, visibleNavItems, setAdminView]);

  const roleBadgeLabel = isAdminAuth ? 'Super Admin' : currentRole?.name || 'Team Member';
  const activeStaffCount = staff.filter((s) => s.active).length;

  const isActive = (id: AdminView) => {
    if (id === 'quotations') {
      return (
        adminView === 'quotations' ||
        adminView === 'quotation-editor' ||
        adminView === 'quotation-preview'
      );
    }
    return adminView === id;
  };

  const handleNav = (id: AdminView) => {
    setAdminView(id);
    setMobileMenuOpen(false);
  };

  const openStaffMobile = () => {
    setStaffView('home');
    setAppMode('staff');
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 ${
          collapsed ? 'w-20' : 'w-60'
        } h-screen bg-surface-container-lowest border-r border-outline-variant flex-col justify-between transition-[width] duration-150 ease-out`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 shrink-0 px-4 border-b border-outline-variant flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
                <Network className="w-5 h-5" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[14px] font-semibold text-on-surface leading-tight truncate">
                    NETS Field CRM
                  </span>
                  <span className="text-[12px] font-medium text-on-surface-variant truncate">
                    {roleBadgeLabel}
                  </span>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary Navigation" className="p-2.5 flex flex-col gap-1 overflow-y-auto">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  } ${collapsed ? 'justify-center px-2' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Install App + Switch to Staff Mobile + Team Count + Logout */}
        <div className="p-3 shrink-0 border-t border-outline-variant flex flex-col gap-2">
          <PWAInstallButton collapsed={collapsed} variant="sidebar" />
          <button
            type="button"
            onClick={openStaffMobile}
            title={collapsed ? 'Open Staff Mobile App' : undefined}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-outline-variant bg-surface text-primary hover:bg-primary-container text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Staff Mobile View</span>}
          </button>

          <button
            type="button"
            onClick={logout}
            title={collapsed ? 'Sign out' : undefined}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error hover:border-error/40 hover:bg-error-container/40 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Sign Out</span>}
          </button>

          {!collapsed && (
            <div className="px-1 pt-1 flex flex-col">
              <span className="text-[12px] font-semibold text-on-surface truncate">
                {user?.email ?? 'Admin'}
              </span>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {activeStaffCount} of {staff.length} reps active
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Button + Overlay */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-surface-container-lowest min-h-screen border-r border-outline-variant flex flex-col justify-between z-10">
            <div>
              <div className="h-16 px-4 border-b border-outline-variant flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center">
                    <Network className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[14px] font-semibold text-on-surface">NETS Field CRM</span>
                    <span className="text-[12px] text-on-surface-variant">{roleBadgeLabel}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface-variant"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="p-3 flex flex-col gap-1">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="p-3 border-t border-outline-variant flex flex-col gap-2">
              <PWAInstallButton variant="full" />
              <button
                type="button"
                onClick={openStaffMobile}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-primary bg-primary-container text-on-primary-container text-[13px] font-semibold cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Switch to Staff Mobile View</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-outline-variant bg-surface text-on-surface-variant hover:text-error text-[13px] font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-150 ease-out print:pl-0 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-60'
        }`}
      >
        {/* Mobile-only compact sticky menu bar */}
        <div className="no-print lg:hidden sticky top-0 z-30 h-14 px-4 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="w-9 h-9 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
            NETS Field CRM
          </span>
          <button
            type="button"
            onClick={openStaffMobile}
            className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface text-primary text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Staff App</span>
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
