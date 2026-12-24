'use client';

import React from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { AuthScreen } from './AuthScreen';
import { CrmProvider, useCrm } from './CrmContext';
import { AdminShell } from './AdminShell';
import { AdminDashboardView } from './AdminDashboardView';
import { StaffListView } from './StaffListView';
import { RolesPermissionsView } from './RolesPermissionsView';
import { StaffReportView } from './StaffReportView';
import { LocationsInstitutionsView } from './LocationsInstitutionsView';
import { QuotationsListView } from './QuotationsListView';
import { QuotationEditorView } from './QuotationEditorView';
import { QuotationPreviewView } from './QuotationPreviewView';
import { CompanySettingsView } from './CompanySettingsView';
import { StaffMobileHomeView } from './StaffMobileHomeView';
import { DailyVisitView } from './DailyVisitView';
import { ToastNotification } from './ToastNotification';
import { PostOrderChoice, PostOrderNextStepModal } from './PostOrderNextStepModal';
import { OfflineIndicator } from './OfflineIndicator';
import { ServiceWorkerRegistrar } from './ServiceWorkerRegistrar';

function AccessRestrictedNotice({ label }: { label: string }) {
  return (
    <div className="flex-1 p-8 flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 text-center flex flex-col gap-2">
        <h2 className="text-[18px] font-semibold text-on-surface">Access Restricted</h2>
        <p className="text-[13px] text-on-surface-variant">
          Your assigned role does not have permission to view <strong>{label}</strong>. Ask your Super Admin to enable Read access in Roles &amp; Permissions.
        </p>
      </div>
    </div>
  );
}

function ActiveWorkspace() {
  const { user } = useAuth();
  const { appMode, adminView, staffView, hasManagementAccess, can } = useCrm();

  if (appMode === 'staff' || (user?.role === 'staff' && !hasManagementAccess)) {
    if (staffView === 'daily-visit') {
      return can('visits', 'add') || can('visits', 'read') ? (
        <DailyVisitView />
      ) : (
        <StaffMobileHomeView />
      );
    }
    if (staffView === 'quotation-editor') {
      return can('quotations', 'read') || can('quotations', 'add') || can('quotations', 'edit') ? (
        <QuotationEditorView />
      ) : (
        <StaffMobileHomeView />
      );
    }
    if (staffView === 'quotation-preview') {
      return can('quotations', 'read') ? <QuotationPreviewView /> : <StaffMobileHomeView />;
    }
    return <StaffMobileHomeView />;
  }

  return (
    <AdminShell>
      {adminView === 'dashboard' &&
        (can('dashboard', 'read') ? (
          <AdminDashboardView />
        ) : (
          <AccessRestrictedNotice label="Dashboard & Analytics" />
        ))}
      {adminView === 'staff-list' &&
        (can('staff', 'read') ? (
          <StaffListView />
        ) : (
          <AccessRestrictedNotice label="Staff List" />
        ))}
      {adminView === 'roles' &&
        (can('roles', 'read') ? (
          <RolesPermissionsView />
        ) : (
          <AccessRestrictedNotice label="Roles & Permissions" />
        ))}
      {adminView === 'staff-report' &&
        (can('dashboard', 'read') ? (
          <StaffReportView />
        ) : (
          <AccessRestrictedNotice label="Staff-Wise Report" />
        ))}
      {adminView === 'locations' &&
        (can('locations', 'read') ? (
          <LocationsInstitutionsView />
        ) : (
          <AccessRestrictedNotice label="Locations & Schools" />
        ))}
      {adminView === 'quotations' &&
        (can('quotations', 'read') ? (
          <QuotationsListView />
        ) : (
          <AccessRestrictedNotice label="Quotations & Orders" />
        ))}
      {adminView === 'quotation-editor' &&
        (can('quotations', 'read') || can('quotations', 'add') || can('quotations', 'edit') ? (
          <QuotationEditorView />
        ) : (
          <AccessRestrictedNotice label="Quotation Editor" />
        ))}
      {adminView === 'quotation-preview' &&
        (can('quotations', 'read') ? (
          <QuotationPreviewView />
        ) : (
          <AccessRestrictedNotice label="Quotation Preview" />
        ))}
      {adminView === 'settings' &&
        (can('settings', 'read') ? (
          <CompanySettingsView />
        ) : (
          <AccessRestrictedNotice label="Company & Bank Settings" />
        ))}
    </AdminShell>
  );
}

function DbErrorBanner() {
  const { dbError, retryDbConnect } = useCrm();
  if (!dbError) return null;
  return (
    <div
      role="alert"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,640px)] rounded-xl border border-error/40 bg-error-container text-on-error-container shadow-lg px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="min-w-0 text-[13px] leading-snug">
        <strong className="font-semibold">Database Error: </strong>
        <span>{dbError}</span>
      </div>
      <button
        type="button"
        onClick={retryDbConnect}
        className="shrink-0 px-3 py-1.5 rounded-lg bg-error text-on-error text-[12px] font-semibold hover:opacity-95 cursor-pointer"
      >
        Retry
      </button>
    </div>
  );
}

function GlobalPostOrderModal() {
  const {
    pendingPostOrder,
    applyPostOrderAction,
    dismissPostOrderModal,
    can,
    isAdminAuth,
  } = useCrm();

  if (!pendingPostOrder) return null;

  const canCloseLead = isAdminAuth || can('locations', 'edit') || can('visits', 'add');

  const handleConfirm = (choice: PostOrderChoice, nextVisitDate?: string) => {
    const info = pendingPostOrder;
    applyPostOrderAction({
      institutionId: info.institutionId,
      action: choice,
      nextVisitDate,
      staffId: info.staffId,
      visitId: info.visitId,
    });
    dismissPostOrderModal();
    info.onDone?.();
  };

  return (
    <PostOrderNextStepModal
      key={`${pendingPostOrder.institutionId}-${pendingPostOrder.orderNo ?? pendingPostOrder.visitId ?? 'order'}`}
      open
      schoolName={pendingPostOrder.schoolName}
      orderNo={pendingPostOrder.orderNo}
      canCloseLead={canCloseLead}
      onConfirm={handleConfirm}
    />
  );
}

function AuthGate() {
  const { token, user, loadingSession } = useAuth();

  if (loadingSession) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 text-on-surface-variant">
        <div className="w-8 h-8 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
        <p className="text-[13px] font-medium">Restoring your session...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <CrmProvider key={`${user.role}-${user.id}`} authToken={token ?? ''} authUser={user}>
      <DbErrorBanner />
      <ActiveWorkspace />
      <GlobalPostOrderModal />
      <ToastNotification />
    </CrmProvider>
  );
}

export function NetsApp() {
  return (
    <AuthProvider>
      <ServiceWorkerRegistrar />
      <AuthGate />
      <OfflineIndicator />
    </AuthProvider>
  );
}
