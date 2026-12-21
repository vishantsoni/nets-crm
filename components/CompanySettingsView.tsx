'use client';

import React, { useState } from 'react';
import {
  Building2,
  FileText,
  Info,
  Landmark,
  Lock,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useCrm } from './CrmContext';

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
    companySettings.lastUpdated,
  ].join('|');

  return <CompanySettingsForm key={formKey} />;
}

function CompanySettingsForm() {
  const { companySettings, updateCompanySettings, resetCompanySettings, showToast } = useCrm();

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
        </form>
      </main>
    </div>
  );
}
