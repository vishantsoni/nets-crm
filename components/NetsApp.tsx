'use client';

import React from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { AuthScreen } from './AuthScreen';
import { CrmProvider, useCrm } from './CrmContext';
import { AdminShell } from './AdminShell';
import { AdminDashboardView } from './AdminDashboardView';
import { StaffListView } from './StaffListView';
import { StaffReportView } from './StaffReportView';
import { LocationsInstitutionsView } from './LocationsInstitutionsView';
import { QuotationsListView } from './QuotationsListView';
import { QuotationEditorView } from './QuotationEditorView';
import { QuotationPreviewView } from './QuotationPreviewView';
import { CompanySettingsView } from './CompanySettingsView';
import { StaffMobileHomeView } from './StaffMobileHomeView';
import { DailyVisitView } from './DailyVisitView';
import { ToastNotification } from './ToastNotification';
import { OfflineIndicator } from './OfflineIndicator';
import { ServiceWorkerRegistrar } from './ServiceWorkerRegistrar';

function ActiveWorkspace() {
  const { user } = useAuth();
  const { appMode, adminView, staffView } = useCrm();

  if (user?.role === 'staff' || appMode === 'staff') {
    if (staffView === 'daily-visit') {
      return <DailyVisitView />;
    }
    if (staffView === 'quotation-editor') {
      return <QuotationEditorView />;
    }
    if (staffView === 'quotation-preview') {
      return <QuotationPreviewView />;
    }
    return <StaffMobileHomeView />;
  }

  return (
    <AdminShell>
      {adminView === 'dashboard' && <AdminDashboardView />}
      {adminView === 'staff-list' && <StaffListView />}
      {adminView === 'staff-report' && <StaffReportView />}
      {adminView === 'locations' && <LocationsInstitutionsView />}
      {adminView === 'quotations' && <QuotationsListView />}
      {adminView === 'quotation-editor' && <QuotationEditorView />}
      {adminView === 'quotation-preview' && <QuotationPreviewView />}
      {adminView === 'settings' && <CompanySettingsView />}
    </AdminShell>
  );
}

function AuthGate() {
  const { token, user } = useAuth();

  if (!token || !user) {
    return <AuthScreen />;
  }

  return (
    <CrmProvider key={`${user.role}-${user.id}`} authToken={token} authUser={user}>
      <ActiveWorkspace />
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
