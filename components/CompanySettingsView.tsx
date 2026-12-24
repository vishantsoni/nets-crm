'use client';

import React, { useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  FileText,
  Info,
  Landmark,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { VisitFieldRules } from '@/lib/types';

export function CompanySettingsView() {
  const { companySettings } = useCrm();
  const formKey = [
    companySettings.companyName,
    companySettings.phone,
    companySettings.gstin,
    companySettings.address,
    companySettings.logoFilename,
    companySettings.bankName,
    companySettings.bankBranch,
    companySettings.bankAccountNo,
    companySettings.bankIfsc,
    companySettings.defaultDispatchTime,
    companySettings.defaultPaymentTerms,
    companySettings.defaultTermsConditions,
    (companySettings.studentStreams ?? []).join(','),
    JSON.stringify(companySettings.visitFieldRules ?? {}),
    companySettings.lastUpdated,
  ].join('|');

  return <CompanySettingsForm key={formKey} />;
}

function CompanySettingsForm() {
  const {
    companySettings,
    updateCompanySettings,
    resetCompanySettings,
    flushAllData,
    showToast,
    can,
    isAdminAuth,
  } = useCrm();
  const canEditSettings = can('settings', 'edit');
  const [confirmFlushOpen, setConfirmFlushOpen] = useState(false);
  const [flushing, setFlushing] = useState(false);

  const [companyName, setCompanyName] = useState(companySettings.companyName);
  const [phone, setPhone] = useState(companySettings.phone);
  const [gstin, setGstin] = useState(companySettings.gstin);
  const [address, setAddress] = useState(companySettings.address);
  const [logoFilename, setLogoFilename] = useState(companySettings.logoFilename);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(companySettings.logoDataUrl);
  const [bankName, setBankName] = useState(companySettings.bankName);
  const [bankBranch, setBankBranch] = useState(companySettings.bankBranch);
  const [bankAccountNo, setBankAccountNo] = useState(companySettings.bankAccountNo);
  const [bankIfsc, setBankIfsc] = useState(companySettings.bankIfsc);
  const [defaultDispatchTime, setDefaultDispatchTime] = useState(
    companySettings.defaultDispatchTime
  );
  const [defaultPaymentTerms, setDefaultPaymentTerms] = useState(
    companySettings.defaultPaymentTerms
  );
  const [defaultTermsConditions, setDefaultTermsConditions] = useState(
    companySettings.defaultTermsConditions
  );
  const [studentStreams, setStudentStreams] = useState<string[]>(
    companySettings.studentStreams?.length
      ? companySettings.studentStreams
      : ['Science', 'Commerce']
  );
  const [newStreamName, setNewStreamName] = useState('');
  const [visitFieldRules, setVisitFieldRules] = useState<VisitFieldRules>(
    companySettings.visitFieldRules ?? {
      requirePrincipal: true,
      requireCoreHods: true,
      requireOtherHod: false,
      requireStreams: false,
    }
  );

  const handleAddStream = () => {
    const trimmed = newStreamName.trim();
    if (!trimmed) return;
    if (studentStreams.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`Stream "${trimmed}" already exists.`, 'info');
      return;
    }
    setStudentStreams((prev) => [...prev, trimmed]);
    setNewStreamName('');
  };

  const handleRemoveStream = (stream: string) => {
    if (studentStreams.length <= 1) {
      showToast('At least one student stream is required.', 'warning');
      return;
    }
    setStudentStreams((prev) => prev.filter((s) => s !== stream));
  };

  const toggleRule = (key: keyof VisitFieldRules) => {
    setVisitFieldRules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Logo image must be under 2 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoDataUrl(String(reader.result));
      setLogoFilename(file.name);
      showToast(`Logo preview updated: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    updateCompanySettings({
      companyName: companyName.trim() || 'NETS',
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      address: address.trim(),
      logoFilename,
      logoDataUrl,
      bankName: bankName.trim(),
      bankBranch: bankBranch.trim(),
      bankAccountNo: bankAccountNo.trim(),
      bankIfsc: bankIfsc.trim().toUpperCase(),
      defaultDispatchTime: defaultDispatchTime.trim(),
      defaultPaymentTerms: defaultPaymentTerms.trim(),
      defaultTermsConditions: defaultTermsConditions.trim(),
      studentStreams,
      visitFieldRules,
    });
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Top Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-2.5 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
          <span className="text-[14px] font-semibold text-on-surface truncate">
            Configuration
          </span>
          <span className="hidden md:inline text-[12px] text-on-emerald-container font-semibold">
            · Active on Quotations
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canEditSettings && (
            <>
              <button
                type="button"
                onClick={resetCompanySettings}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] sm:text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Reset Defaults</span>
                <span className="sm:hidden">Reset</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-primary text-on-primary text-[12px] sm:text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save Settings</span>
              </button>
            </>
          )}

          <div className="hidden sm:flex w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold items-center justify-center shrink-0">
            AK
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 pb-16 flex flex-col gap-4 sm:gap-6 max-w-6xl w-full mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="font-headline text-[22px] sm:text-[24px] leading-7 sm:leading-8 text-on-surface">
              Company &amp; Quotation Settings
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant mt-0.5">
              Manage legal company identity, bank settlement coordinates, and default quotation terms.
            </p>
          </div>
          <span className="text-[12px] text-on-surface-variant">
            Last updated: {companySettings.lastUpdated} by {companySettings.lastUpdatedBy}
          </span>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="flex flex-col gap-6">
          {/* Top Row: Company Profile + Bank Account Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Company Profile */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-outline-variant">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-semibold text-on-surface">Company Profile</h2>
                    <p className="text-[12px] text-on-surface-variant">
                      Displayed on quotation headers &amp; tax invoices
                    </p>
                  </div>
                </div>
                <span className="text-[12px] font-semibold text-on-emerald-container shrink-0">
                  GST Verified
                </span>
              </div>

              {/* Logo Upload */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-surface border border-outline-variant">
                <div className="w-16 h-16 rounded-lg bg-primary text-on-primary flex flex-col items-center justify-center shrink-0 overflow-hidden">
                  {logoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoDataUrl}
                      alt="Company logo"
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    <>
                      <span className="font-headline text-[16px] tracking-wide">
                        {companyName.slice(0, 6)}
                      </span>
                      <span className="text-[10px] opacity-90">CRM</span>
                    </>
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="company-logo-input"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-primary text-[13px] font-semibold hover:bg-primary-container cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Upload Logo</span>
                    </label>
                    <input
                      id="company-logo-input"
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                    <span className="text-[12px] text-on-surface-variant truncate">
                      {logoFilename}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-variant">
                    PNG, JPG or SVG up to 2 MB (400 × 120 px recommended)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="company-name" className="text-[13px] font-semibold text-on-surface">
                    Company Name
                  </label>
                  <input
                    id="company-name"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="company-phone" className="text-[13px] font-semibold text-on-surface">
                    Phone
                  </label>
                  <input
                    id="company-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="company-gstin" className="text-[13px] font-semibold text-on-surface">
                    GSTIN
                  </label>
                  <span className="text-[12px] text-on-surface-variant">
                    15-digit Tax Identification Number
                  </span>
                </div>
                <input
                  id="company-gstin"
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-[13px] uppercase text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="company-address" className="text-[13px] font-semibold text-on-surface">
                  Registered Address
                </label>
                <textarea
                  id="company-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface resize-none focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </section>

            {/* Bank Account Details */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-outline-variant">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-[16px] font-semibold text-on-surface">
                        Bank Account Details
                      </h2>
                      <p className="text-[12px] text-on-surface-variant">
                        Settlement account printed on all quotations
                      </p>
                    </div>
                  </div>
                  <span className="text-[12px] font-semibold text-on-surface-variant shrink-0">
                    Primary Account
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bank-name" className="text-[13px] font-semibold text-on-surface">
                      Bank Name
                    </label>
                    <input
                      id="bank-name"
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bank-branch" className="text-[13px] font-semibold text-on-surface">
                      Branch
                    </label>
                    <input
                      id="bank-branch"
                      type="text"
                      value={bankBranch}
                      onChange={(e) => setBankBranch(e.target.value)}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bank-account" className="text-[13px] font-semibold text-on-surface">
                      Account Number
                    </label>
                    <input
                      id="bank-account"
                      type="text"
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bank-ifsc" className="text-[13px] font-semibold text-on-surface">
                      IFSC Code
                    </label>
                    <input
                      id="bank-ifsc"
                      type="text"
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value)}
                      className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 font-mono text-[13px] uppercase text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Mandatory Read-Only Notice */}
              <div className="rounded-xl bg-primary-container border border-outline-variant p-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-on-primary-container">
                    <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-[12px] font-semibold">
                      Mandatory Notice (Read-Only)
                    </span>
                  </div>
                  <span className="text-[12px] font-semibold text-primary">Auto-Embedded</span>
                </div>
                <p className="text-[16px] font-semibold text-on-primary-container mt-0.5">
                  {companySettings.mandatoryPaymentNote}
                </p>
                <p className="text-[12px] text-on-surface-variant">
                  Locked by company policy. This notice is automatically printed below bank details on every generated quotation PDF.
                </p>
              </div>
            </section>
          </div>

          {/* Default Quotation Terms */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-outline-variant">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Default Quotation Terms
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Standard commercial terms pre-filled on new quotations
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface-variant">
                <SlidersHorizontal className="w-4 h-4 text-primary" />
                <span>Can be overridden party-wise</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-surface border border-outline-variant">
              <Info className="w-4 h-4 text-primary shrink-0" />
              <p className="text-[12px] text-on-surface-variant">
                These values act as global defaults. Field reps and admins can override dispatch time, payment terms, or T&amp;C party-wise when creating a quotation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="default-dispatch" className="text-[13px] font-semibold text-on-surface">
                  Default Dispatch Time
                </label>
                <input
                  id="default-dispatch"
                  type="text"
                  value={defaultDispatchTime}
                  onChange={(e) => setDefaultDispatchTime(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="default-payment" className="text-[13px] font-semibold text-on-surface">
                  Default Payment Terms
                </label>
                <input
                  id="default-payment"
                  type="text"
                  value={defaultPaymentTerms}
                  onChange={(e) => setDefaultPaymentTerms(e.target.value)}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="default-tc" className="text-[13px] font-semibold text-on-surface">
                Default Terms &amp; Conditions
              </label>
              <textarea
                id="default-tc"
                rows={4}
                value={defaultTermsConditions}
                onChange={(e) => setDefaultTermsConditions(e.target.value)}
                className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </section>

          {/* Visit Form Fields & Student Streams */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-outline-variant">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                  <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Visit Form Fields &amp; Student Streams
                  </h2>
                  <p className="text-[12px] text-on-surface-variant">
                    Control which Principal, HOD &amp; Student fields are mandatory on staff visits, and manage streamwise options
                  </p>
                </div>
              </div>
              <span className="text-[12px] font-semibold text-primary shrink-0">
                Applies to Staff App
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Mandatory Field Toggles */}
              <div className="flex flex-col gap-3">
                <h3 className="text-[14px] font-semibold text-on-surface">
                  Mandatory Field Rules
                </h3>
                <div className="flex flex-col divide-y divide-outline-variant border border-outline-variant rounded-xl overflow-hidden">
                  {(
                    [
                      {
                        key: 'requirePrincipal',
                        title: 'Principal / Chair Person',
                        desc: 'Name and Mobile No required before saving a visit',
                      },
                      {
                        key: 'requireCoreHods',
                        title: 'Core HODs (Phy, Chem, Math, Biology)',
                        desc: 'All 4 subject HOD Name & Mobile No required',
                      },
                      {
                        key: 'requireOtherHod',
                        title: 'Other HOD (at least 1)',
                        desc: 'Require staff to add at least one extra HOD entry',
                      },
                      {
                        key: 'requireStreams',
                        title: 'Student No — Streamwise',
                        desc: 'Require total streamwise student strength > 0',
                      },
                    ] as const
                  ).map((item) => {
                    const enabled = visitFieldRules[item.key];
                    return (
                      <div
                        key={item.key}
                        className="px-4 py-3 bg-surface-container-lowest flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-on-surface">
                            {item.title}
                          </p>
                          <p className="text-[12px] text-on-surface-variant">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`Toggle mandatory ${item.title}`}
                          onClick={() => toggleRule(item.key)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors p-0.5 ${
                            enabled ? 'bg-primary' : 'bg-outline'
                          }`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-surface-container-lowest transition-transform ${
                              enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Student Streams Manager */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-on-surface">
                    Student Streams
                  </h3>
                  <span className="text-[12px] font-semibold text-primary tabular-nums">
                    {studentStreams.length} configured
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newStreamName}
                    onChange={(e) => setNewStreamName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStream();
                      }
                    }}
                    placeholder="Add stream (e.g. Arts, Humanities, PCMB)"
                    aria-label="New student stream name"
                    className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddStream}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-surface border border-outline-variant flex flex-wrap gap-2">
                  {studentStreams.map((stream) => (
                    <span
                      key={stream}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-[13px] font-semibold text-on-surface"
                    >
                      <span>Student - {stream}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveStream(stream)}
                        aria-label={`Remove ${stream} stream`}
                        className="text-on-surface-variant hover:text-error cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>

                <p className="text-[12px] text-on-surface-variant">
                  Staff will see these streams on every Daily Visit form and can also add extra streams per school during a visit. Click &ldquo;Save Settings&rdquo; above to apply changes.
                </p>
              </div>
            </div>
          </section>
        </form>

        {/* Data Reset / Flush Card — Super Admin only */}
        {isAdminAuth && (
          <section className="max-w-5xl mt-6 bg-surface-container-lowest border border-error/30 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  Flush All CRM Data
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-0.5 max-w-xl">
                  Permanently delete all staff, institutions, visits, quotations, and extra locations from both the database and browser cache. Only <strong>Bengaluru East</strong> location, your Admin login, and Company Settings will remain.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmFlushOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-error text-error bg-surface-container-lowest hover:bg-error-container text-[13px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Flush All Data</span>
            </button>
          </section>
        )}
      </main>

      {confirmFlushOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="flush-confirm-title"
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl p-6 flex flex-col gap-4"
          >
            <h3 id="flush-confirm-title" className="font-headline text-[19px] text-on-surface">
              Flush all CRM records?
            </h3>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              This will delete all staff accounts, schools/institutions, visit logs, quotations, and all locations except <strong>Bengaluru East</strong>. Your Admin login and Company Settings will not be deleted.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={flushing}
                onClick={() => setConfirmFlushOpen(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={flushing}
                onClick={async () => {
                  setFlushing(true);
                  const ok = await flushAllData();
                  setFlushing(false);
                  if (ok) setConfirmFlushOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-error text-on-error text-[13px] font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
              >
                {flushing ? 'Flushing...' : 'Yes, Flush Everything'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
