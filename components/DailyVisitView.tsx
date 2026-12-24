'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  FileText,
  GraduationCap,
  LocateFixed,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { getOffsetDateISO } from '@/lib/format';
import {
  CORE_HOD_SUBJECTS,
  HodEntry,
  OrderStatus,
  StudentStreamEntry,
} from '@/lib/types';

const PRODUCT_OPTIONS = [
  'Formula Book 10th',
  'Formula Book 12th',
  'Answer Sheet',
  'Lab Manual',
  'Question Bank',
];

export function DailyVisitView() {
  const {
    staff,
    locations,
    institutions,
    visits,
    companySettings,
    activeStaffId,
    activeInstitutionForVisit,
    setStaffView,
    saveVisit,
    closeLeadFromVisit,
    openPostOrderModal,
    createQuotationFromContext,
    showToast,
    can,
    isAdminAuth,
  } = useCrm();
  const canAddVisit = can('visits', 'add');
  const canCloseLead = isAdminAuth || can('locations', 'edit') || can('visits', 'add');
  const canAddQuote = can('quotations', 'add');

  const rules = companySettings.visitFieldRules ?? {
    requirePrincipal: true,
    requireCoreHods: true,
    requireOtherHod: false,
    requireStreams: false,
  };
  const configuredStreams = useMemo(
    () =>
      companySettings.studentStreams?.length
        ? companySettings.studentStreams
        : ['Science', 'Commerce'],
    [companySettings.studentStreams]
  );

  const activeStaff = useMemo(
    () => staff.find((s) => s.id === activeStaffId) ?? staff[0],
    [staff, activeStaffId]
  );

  const institution = useMemo(() => {
    if (activeInstitutionForVisit) {
      const match = institutions.find((i) => i.id === activeInstitutionForVisit.institutionId);
      if (match) return match;
    }
    return institutions.find((i) => i.status === 'Open') ?? institutions[0];
  }, [activeInstitutionForVisit, institutions]);

  const location = useMemo(
    () => locations.find((l) => l.id === institution?.locationId),
    [locations, institution]
  );

  const [punchLat, setPunchLat] = useState<number>(
    activeInstitutionForVisit?.punchLat ?? 13.2602
  );
  const [punchLng, setPunchLng] = useState<number>(
    activeInstitutionForVisit?.punchLng ?? 76.4705
  );
  const [punchedAtLabel, setPunchedAtLabel] = useState<string>(
    activeInstitutionForVisit?.punchedAtLabel ?? '11:12 AM'
  );
  const [refreshingGps, setRefreshingGps] = useState(false);

  const [isOutsideMeeting, setIsOutsideMeeting] = useState(false);
  const [meetingPlaceNote, setMeetingPlaceNote] = useState(
    'Faculty Residence, Vidyanagar 2nd Cross'
  );
  const [address, setAddress] = useState(institution?.address ?? '');
  const [contactPerson, setContactPerson] = useState(institution?.contactPerson ?? '');
  const [contactMobile, setContactMobile] = useState(institution?.phone ?? '');
  const [contactDesignation, setContactDesignation] = useState(
    institution?.designation ?? 'Principal'
  );
  const [discussion, setDiscussion] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([
    'Formula Book 10th',
    'Formula Book 12th',
    'Answer Sheet',
  ]);
  const [finalDiscussion, setFinalDiscussion] = useState('');
  const [nextVisitDate, setNextVisitDate] = useState<string>(getOffsetDateISO(1));
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('quotation_needed');

  const previousVisit = useMemo(
    () => (institution ? visits.find((v) => v.institutionId === institution.id) : undefined),
    [visits, institution]
  );

  // Principal / Chair Person details (pre-filled from latest saved institution/visit)
  const [principalName, setPrincipalName] = useState(
    institution?.principalName ||
      previousVisit?.principalName ||
      institution?.contactPerson ||
      ''
  );
  const [principalMobile, setPrincipalMobile] = useState(
    institution?.principalMobile ||
      previousVisit?.principalMobile ||
      institution?.phone ||
      ''
  );

  // Core HODs: Physics, Chemistry, Math, Biology
  const [coreHods, setCoreHods] = useState<HodEntry[]>(() => {
    const savedHods = institution?.hods ?? previousVisit?.hods ?? [];
    return CORE_HOD_SUBJECTS.map((subject) => {
      const existing = savedHods.find(
        (h) => h.subject.toLowerCase() === subject.toLowerCase()
      );
      return {
        id: existing?.id ?? `hod-core-${subject.toLowerCase()}`,
        subject,
        name: existing?.name ?? '',
        mobile: existing?.mobile ?? '',
        isCore: true,
      };
    });
  });

  // Dynamic Other HODs
  const [otherHods, setOtherHods] = useState<HodEntry[]>(() => {
    const savedHods = institution?.hods ?? previousVisit?.hods ?? [];
    return savedHods.filter(
      (h) =>
        !CORE_HOD_SUBJECTS.some(
          (subj) => subj.toLowerCase() === h.subject.toLowerCase()
        )
    );
  });

  // Streamwise Student Counts (configured by Admin + custom added by staff)
  const [streamCounts, setStreamCounts] = useState<Record<string, string>>(() => {
    const saved = institution?.studentCounts ?? previousVisit?.studentCounts ?? [];
    const map: Record<string, string> = {};
    for (const s of configuredStreams) {
      const match = saved.find((e) => e.stream.toLowerCase() === s.toLowerCase());
      map[s] = match && match.count > 0 ? String(match.count) : '';
    }
    return map;
  });

  const [customStreams, setCustomStreams] = useState<
    Array<{ id: string; stream: string; count: string }>
  >(() => {
    const saved = institution?.studentCounts ?? previousVisit?.studentCounts ?? [];
    return saved
      .filter(
        (e) =>
          !configuredStreams.some(
            (cs) => cs.toLowerCase() === e.stream.toLowerCase()
          )
      )
      .map((e, idx) => ({
        id: `custom-stream-${idx}-${e.stream}`,
        stream: e.stream,
        count: e.count > 0 ? String(e.count) : '',
      }));
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const totalStudents = useMemo(() => {
    const baseTotal = configuredStreams.reduce((sum, s) => {
      const n = parseInt(streamCounts[s] || '0', 10);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
    const customTotal = customStreams.reduce((sum, c) => {
      const n = parseInt(c.count || '0', 10);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
    return baseTotal + customTotal;
  }, [configuredStreams, streamCounts, customStreams]);

  const updateCoreHod = (subject: string, field: 'name' | 'mobile', value: string) => {
    setCoreHods((prev) =>
      prev.map((h) => (h.subject === subject ? { ...h, [field]: value } : h))
    );
    setValidationErrors((prev) => {
      const key = `hod-${subject.toLowerCase()}-${field}`;
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const addOtherHodRow = () => {
    setOtherHods((prev) => [
      ...prev,
      {
        id: `hod-other-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subject: '',
        name: '',
        mobile: '',
        isCore: false,
      },
    ]);
  };

  const updateOtherHod = (
    id: string,
    field: 'subject' | 'name' | 'mobile',
    value: string
  ) => {
    setOtherHods((prev) =>
      prev.map((h) => (h.id === id ? { ...h, [field]: value } : h))
    );
    setValidationErrors((prev) => {
      if (!prev['other-hod']) return prev;
      const next = { ...prev };
      delete next['other-hod'];
      return next;
    });
  };

  const removeOtherHod = (id: string) => {
    setOtherHods((prev) => prev.filter((h) => h.id !== id));
  };

  const addCustomStreamRow = () => {
    setCustomStreams((prev) => [
      ...prev,
      {
        id: `custom-stream-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stream: '',
        count: '',
      },
    ]);
  };

  const updateCustomStream = (
    id: string,
    field: 'stream' | 'count',
    value: string
  ) => {
    setCustomStreams((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
    setValidationErrors((prev) => {
      if (!prev['streams']) return prev;
      const next = { ...prev };
      delete next['streams'];
      return next;
    });
  };

  const removeCustomStream = (id: string) => {
    setCustomStreams((prev) => prev.filter((c) => c.id !== id));
  };

  const validateRequiredFields = (): boolean => {
    const errors: Record<string, string> = {};

    if (rules.requirePrincipal) {
      if (!principalName.trim()) {
        errors['principal-name'] = 'Principal / Chair Person Name is required';
      }
      if (!principalMobile.trim()) {
        errors['principal-mobile'] = 'Principal / Chair Person Mobile No is required';
      }
    }

    if (rules.requireCoreHods) {
      for (const h of coreHods) {
        if (!h.name.trim()) {
          errors[`hod-${h.subject.toLowerCase()}-name`] = `HOD ${h.subject} Name required`;
        }
        if (!h.mobile.trim()) {
          errors[`hod-${h.subject.toLowerCase()}-mobile`] = `HOD ${h.subject} Mobile required`;
        }
      }
    }

    if (rules.requireOtherHod) {
      const validOther = otherHods.some(
        (h) => h.subject.trim() && h.name.trim() && h.mobile.trim()
      );
      if (!validOther) {
        errors['other-hod'] = 'Add at least 1 Other HOD with Subject, Name & Mobile';
      }
    }

    if (rules.requireStreams && totalStudents <= 0) {
      errors['streams'] = 'Enter student count for at least one stream';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextVisitDate)) {
      errors['next-visit-date'] = 'Next Visit Plan Date is mandatory';
    }

    setValidationErrors(errors);
    const firstKey = Object.keys(errors)[0];
    if (firstKey) {
      showToast(errors[firstKey], 'warning');
      if (typeof document !== 'undefined') {
        const el = document.getElementById(firstKey);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }
    return true;
  };

  const toggleProduct = (product: string) => {
    setSelectedProducts((prev) =>
      prev.includes(product) ? prev.filter((p) => p !== product) : [...prev, product]
    );
  };

  const handleRecaptureGps = () => {
    setRefreshingGps(true);
    const updateTime = () => {
      const d = new Date();
      let h = d.getHours();
      const m = String(d.getMinutes()).padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      setPunchedAtLabel(`${String(h).padStart(2, '0')}:${m} ${ampm}`);
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPunchLat(Number(pos.coords.latitude.toFixed(4)));
          setPunchLng(Number(pos.coords.longitude.toFixed(4)));
          updateTime();
          setRefreshingGps(false);
          showToast('GPS coordinates refreshed');
        },
        () => {
          updateTime();
          setRefreshingGps(false);
          showToast('Using last verified GPS coordinates', 'info');
        },
        { enableHighAccuracy: false, timeout: 2500 }
      );
    } else {
      updateTime();
      setRefreshingGps(false);
      showToast('GPS unavailable; kept fallback coordinates', 'info');
    }
  };

  const persistVisitRecord = () => {
    if (!institution || !activeStaff) return null;

    const compiledHods: HodEntry[] = [
      ...coreHods.map((h) => ({
        ...h,
        name: h.name.trim(),
        mobile: h.mobile.trim(),
        isCore: true,
      })),
      ...otherHods
        .filter((h) => h.subject.trim() || h.name.trim() || h.mobile.trim())
        .map((h) => ({
          ...h,
          subject: h.subject.trim() || 'Other',
          name: h.name.trim(),
          mobile: h.mobile.trim(),
          isCore: false,
        })),
    ];

    const compiledStreams: StudentStreamEntry[] = [
      ...configuredStreams.map((stream) => {
        const parsed = parseInt(streamCounts[stream] || '0', 10);
        return {
          stream,
          count: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
          isCustom: false,
        };
      }),
      ...customStreams
        .filter((c) => c.stream.trim())
        .map((c) => {
          const parsed = parseInt(c.count || '0', 10);
          return {
            stream: c.stream.trim(),
            count: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
            isCustom: true,
          };
        }),
    ];

    return saveVisit({
      institutionId: institution.id,
      staffId: activeStaff.id,
      locationId: institution.locationId,
      punchLat,
      punchLng,
      gpsVerified: true,
      isOutsideMeeting,
      meetingPlaceNote: isOutsideMeeting ? meetingPlaceNote.trim() : undefined,
      addressOverride: address.trim(),
      contactPerson: contactPerson.trim() || principalName.trim() || institution.contactPerson,
      contactMobile: contactMobile.trim() || principalMobile.trim() || institution.phone,
      contactDesignation: contactDesignation.trim() || institution.designation,
      discussion:
        discussion.trim() ||
        `Met ${contactPerson || principalName || institution.contactPerson} regarding 2027 academic session supply.`,
      focusProducts: selectedProducts,
      finalDiscussion:
        finalDiscussion.trim() || 'Follow up with formal quotation and dispatch schedule.',
      nextVisitDate,
      orderStatus,
      principalName: principalName.trim(),
      principalMobile: principalMobile.trim(),
      hods: compiledHods,
      studentCounts: compiledStreams,
    });
  };

  const handleSaveVisit = () => {
    if (!validateRequiredFields()) return;
    const saved = persistVisitRecord();
    if (orderStatus === 'order_confirmed' && institution && activeStaff && saved) {
      openPostOrderModal({
        institutionId: institution.id,
        schoolName: institution.name,
        staffId: activeStaff.id,
        visitId: saved.id,
        onDone: () => setStaffView('home'),
      });
      return;
    }
    setStaffView('home');
  };

  const handleCloseLead = () => {
    if (!institution || !activeStaff) return;
    if (discussion.trim() || finalDiscussion.trim()) {
      persistVisitRecord();
    }
    closeLeadFromVisit(institution.id, activeStaff.id);
  };

  const handleCreateQuotation = () => {
    if (!institution || !activeStaff) return;
    if (!validateRequiredFields()) return;
    const saved = persistVisitRecord();
    createQuotationFromContext({
      institutionId: institution.id,
      visitId: saved?.id,
      preparedByStaffId: activeStaff.id,
    });
  };

  if (!institution) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-surface">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 text-center max-w-sm">
          <p className="text-[14px] font-semibold text-on-surface">No institution selected</p>
          <button
            type="button"
            onClick={() => setStaffView('home')}
            className="mt-4 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
          >
            Back to Staff Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-container-low/60 flex justify-center">
      <div className="min-h-screen w-full max-w-md flex flex-col bg-surface border-x border-outline-variant relative shadow-sm">
        {/* Top Mobile Header */}
        <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setStaffView('home')}
              aria-label="Back to Staff Home"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] font-semibold text-on-surface leading-tight truncate">
                Daily Visit &amp; Punch-In
              </h1>
              <p className="text-[12px] text-on-surface-variant leading-tight truncate">
                {activeStaff?.name} · Field Rep
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-container text-on-emerald-container text-[11px] font-semibold whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            Punched In
          </span>
        </header>

        {/* Scrollable Form Content */}
        <main className="flex-1 px-4 pt-4 pb-28 flex flex-col gap-4">
          {/* Selected Institution & GPS Check-In Card */}
          <section
            aria-label="Check-in summary"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  Selected Institution
                </span>
                <h2 className="font-display text-[20px] leading-snug text-on-surface mt-0.5">
                  {institution.name}
                </h2>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded bg-primary-container text-on-primary-container text-[11px] font-semibold shrink-0">
                {location?.name ?? 'Zone'}
              </span>
            </div>

            {/* GPS Coordinate & Timestamp */}
            <div className="rounded-lg bg-emerald-container border border-emerald-accent/30 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <LocateFixed
                  className="w-4 h-4 text-on-emerald-container shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-on-emerald-container truncate">
                    Checked-in: {punchedAtLabel} · GPS captured
                  </p>
                  <p className="font-mono text-[12px] text-on-emerald-container tabular-nums truncate">
                    {punchLat.toFixed(4)}° N, {punchLng.toFixed(4)}° E
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRecaptureGps}
                disabled={refreshingGps}
                title="Refresh GPS coordinates"
                aria-label="Refresh GPS coordinates"
                className="w-8 h-8 rounded-lg bg-surface-container-lowest/80 text-on-emerald-container inline-flex items-center justify-center shrink-0 cursor-pointer hover:bg-surface-container-lowest disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshingGps ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Outside Meeting Switch Toggle */}
            <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="outside-meeting-toggle"
                  className="text-[13px] font-semibold text-on-surface cursor-pointer block"
                >
                  Outside Meeting (e.g., Faculty Residence)
                </label>
                <p className="text-[12px] text-on-surface-variant">
                  Logs actual place while attached to {institution.name}
                </p>
              </div>
              <button
                id="outside-meeting-toggle"
                type="button"
                role="switch"
                aria-checked={isOutsideMeeting}
                onClick={() => setIsOutsideMeeting((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors p-0.5 ${
                  isOutsideMeeting ? 'bg-primary' : 'bg-outline'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-surface-container-lowest transition-transform ${
                    isOutsideMeeting ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {isOutsideMeeting && (
              <div className="rounded-lg bg-warning-container border border-warning p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="actual-meeting-place"
                    className="text-[12px] font-semibold text-on-warning-container"
                  >
                    Actual Meeting Place / Address
                  </label>
                  <span className="text-[11px] font-medium text-on-warning-container truncate">
                    Attached: {institution.name}
                  </span>
                </div>
                <input
                  id="actual-meeting-place"
                  type="text"
                  value={meetingPlaceNote}
                  onChange={(e) => setMeetingPlaceNote(e.target.value)}
                  placeholder="Enter cafe, residence, or off-campus address"
                  className="w-full px-3 py-2 rounded-lg border border-warning bg-surface-container-lowest text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}
          </section>

          {/* Institution & Contact Details */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
            <h3 className="text-[14px] font-semibold text-on-surface pb-2 border-b border-outline-variant">
              Institution &amp; Contact
            </h3>

            <div className="flex flex-col gap-1">
              <label htmlFor="inst-name" className="text-[12px] font-semibold text-on-surface">
                Name of Institution
              </label>
              <input
                id="inst-name"
                type="text"
                value={institution.name}
                readOnly
                className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-low text-[14px] text-on-surface"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="inst-address" className="text-[12px] font-semibold text-on-surface">
                Address &amp; Location
              </label>
              <input
                id="inst-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="contact-person" className="text-[12px] font-semibold text-on-surface">
                  Person Name
                </label>
                <input
                  id="contact-person"
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-mobile" className="text-[12px] font-semibold text-on-surface">
                  Mobile No
                </label>
                <input
                  id="contact-mobile"
                  type="tel"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="contact-designation"
                className="text-[12px] font-semibold text-on-surface"
              >
                Designation
              </label>
              <input
                id="contact-designation"
                type="text"
                value={contactDesignation}
                onChange={(e) => setContactDesignation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </section>

          {/* Principal & HOD Details */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <h3 className="text-[14px] font-semibold text-on-surface">
                  Principal &amp; HOD Details
                </h3>
              </div>
              {rules.requireCoreHods && (
                <span className="text-[11px] font-semibold text-error">
                  * Required
                </span>
              )}
            </div>

            {/* Principal / Chair Person */}
            <div className="rounded-lg bg-surface border border-outline-variant p-3 flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-on-surface">
                Principal / Chair Person{' '}
                {rules.requirePrincipal && <span className="text-error">*</span>}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <input
                    id="principal-name"
                    type="text"
                    value={principalName}
                    onChange={(e) => {
                      setPrincipalName(e.target.value);
                      setValidationErrors((prev) => {
                        if (!prev['principal-name']) return prev;
                        const next = { ...prev };
                        delete next['principal-name'];
                        return next;
                      });
                    }}
                    placeholder="Principal / Chair Person Name"
                    className={`w-full px-3 py-2 rounded-lg border bg-surface-container-lowest text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                      validationErrors['principal-name']
                        ? 'border-error'
                        : 'border-outline-variant'
                    }`}
                  />
                  {validationErrors['principal-name'] && (
                    <span className="text-[11px] text-error">
                      {validationErrors['principal-name']}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <input
                    id="principal-mobile"
                    type="tel"
                    value={principalMobile}
                    onChange={(e) => {
                      setPrincipalMobile(e.target.value);
                      setValidationErrors((prev) => {
                        if (!prev['principal-mobile']) return prev;
                        const next = { ...prev };
                        delete next['principal-mobile'];
                        return next;
                      });
                    }}
                    placeholder="Mobile No"
                    className={`w-full px-3 py-2 rounded-lg border bg-surface-container-lowest text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                      validationErrors['principal-mobile']
                        ? 'border-error'
                        : 'border-outline-variant'
                    }`}
                  />
                  {validationErrors['principal-mobile'] && (
                    <span className="text-[11px] text-error">
                      {validationErrors['principal-mobile']}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 4 Core HODs: Physics, Chemistry, Math, Biology */}
            <div className="flex flex-col gap-2.5">
              {coreHods.map((hod) => {
                const nameErrKey = `hod-${hod.subject.toLowerCase()}-name`;
                const mobErrKey = `hod-${hod.subject.toLowerCase()}-mobile`;
                const hasNameErr = Boolean(validationErrors[nameErrKey]);
                const hasMobErr = Boolean(validationErrors[mobErrKey]);
                return (
                  <div
                    key={hod.id}
                    className="rounded-lg border border-outline-variant p-3 flex flex-col gap-2 bg-surface-container-lowest"
                  >
                    <span className="text-[12px] font-semibold text-on-surface">
                      HOD {hod.subject}{' '}
                      {rules.requireCoreHods && <span className="text-error">*</span>}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="flex flex-col gap-1">
                        <input
                          id={nameErrKey}
                          type="text"
                          value={hod.name}
                          onChange={(e) => updateCoreHod(hod.subject, 'name', e.target.value)}
                          placeholder={`HOD ${hod.subject} Name`}
                          className={`w-full px-3 py-2 rounded-lg border bg-surface text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                            hasNameErr ? 'border-error' : 'border-outline-variant'
                          }`}
                        />
                        {hasNameErr && (
                          <span className="text-[11px] text-error">
                            {validationErrors[nameErrKey]}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <input
                          id={mobErrKey}
                          type="tel"
                          value={hod.mobile}
                          onChange={(e) => updateCoreHod(hod.subject, 'mobile', e.target.value)}
                          placeholder="Mobile No"
                          className={`w-full px-3 py-2 rounded-lg border bg-surface text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                            hasMobErr ? 'border-error' : 'border-outline-variant'
                          }`}
                        />
                        {hasMobErr && (
                          <span className="text-[11px] text-error">
                            {validationErrors[mobErrKey]}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dynamic Other HODs */}
            <div id="other-hod" className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-on-surface">
                  Other HODs{' '}
                  {rules.requireOtherHod && <span className="text-error">*</span>}
                </span>
                <button
                  type="button"
                  onClick={addOtherHodRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-primary text-primary bg-primary-container/50 hover:bg-primary-container text-[12px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Other HOD</span>
                </button>
              </div>

              {validationErrors['other-hod'] && (
                <p className="text-[11px] text-error">{validationErrors['other-hod']}</p>
              )}

              {otherHods.map((hod) => (
                <div
                  key={hod.id}
                  className="rounded-lg border border-outline-variant bg-surface p-2.5 flex flex-col gap-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={hod.subject}
                      onChange={(e) => updateOtherHod(hod.id, 'subject', e.target.value)}
                      placeholder="Department / Subject (e.g. English, CS)"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => removeOtherHod(hod.id)}
                      aria-label="Remove Other HOD"
                      className="w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={hod.name}
                      onChange={(e) => updateOtherHod(hod.id, 'name', e.target.value)}
                      placeholder="HOD Name"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <input
                      type="tel"
                      value={hod.mobile}
                      onChange={(e) => updateOtherHod(hod.id, 'mobile', e.target.value)}
                      placeholder="Mobile No"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Student No - Streamwise */}
          <section
            id="streams"
            className={`bg-surface-container-lowest border rounded-xl p-4 flex flex-col gap-3 ${
              validationErrors['streams'] ? 'border-error' : 'border-outline-variant'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-outline-variant">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <h3 className="text-[14px] font-semibold text-on-surface">
                  Student No — Streamwise{' '}
                  {rules.requireStreams && <span className="text-error">*</span>}
                </h3>
              </div>
              <span className="text-[12px] font-semibold text-primary tabular-nums">
                Total: {totalStudents}
              </span>
            </div>

            {validationErrors['streams'] && (
              <p className="text-[11px] text-error">{validationErrors['streams']}</p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {configuredStreams.map((stream) => (
                <div key={stream} className="flex flex-col gap-1">
                  <label
                    htmlFor={`stream-${stream}`}
                    className="text-[12px] font-semibold text-on-surface truncate"
                  >
                    Student - {stream}
                  </label>
                  <input
                    id={`stream-${stream}`}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={streamCounts[stream] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStreamCounts((prev) => ({ ...prev, [stream]: val }));
                      setValidationErrors((prev) => {
                        if (!prev['streams']) return prev;
                        const next = { ...prev };
                        delete next['streams'];
                        return next;
                      });
                    }}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface text-[14px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              ))}
            </div>

            {/* Dynamic Other Student Streams */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Other Student Streams
                </span>
                <button
                  type="button"
                  onClick={addCustomStreamRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-primary text-primary bg-primary-container/50 hover:bg-primary-container text-[12px] font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Other Stream</span>
                </button>
              </div>

              {customStreams.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.stream}
                    onChange={(e) => updateCustomStream(item.id, 'stream', e.target.value)}
                    placeholder="Stream (e.g. Arts, PCMB)"
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-outline-variant bg-surface text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={item.count}
                    onChange={(e) => updateCustomStream(item.id, 'count', e.target.value)}
                    placeholder="Qty"
                    className="w-24 px-2.5 py-2 rounded-lg border border-outline-variant bg-surface text-[13px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomStream(item.id)}
                    aria-label="Remove custom stream"
                    className="w-9 h-9 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-error inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Meeting Notes & Focus Products */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
            <h3 className="text-[14px] font-semibold text-on-surface pb-2 border-b border-outline-variant">
              Meeting Notes &amp; Products
            </h3>

            <div className="flex flex-col gap-1">
              <label htmlFor="visit-discussion" className="text-[12px] font-semibold text-on-surface">
                Discussion
              </label>
              <textarea
                id="visit-discussion"
                rows={3}
                value={discussion}
                onChange={(e) => setDiscussion(e.target.value)}
                placeholder="Presented 2027 edition sample copies and discussed student strength..."
                className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">Focus Products</span>
              <div className="flex flex-wrap gap-1.5">
                {PRODUCT_OPTIONS.map((product) => {
                  const selected = selectedProducts.includes(product);
                  return (
                    <button
                      key={product}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleProduct(product)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {product}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="final-discussion" className="text-[12px] font-semibold text-on-surface">
                Final Discussion
              </label>
              <textarea
                id="final-discussion"
                rows={2}
                value={finalDiscussion}
                onChange={(e) => setFinalDiscussion(e.target.value)}
                placeholder="Next steps, discount commitment, or delivery timeline..."
                className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[14px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </section>

          {/* Follow-Up & Order Outcome */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
            <h3 className="text-[14px] font-semibold text-on-surface pb-2 border-b border-outline-variant">
              Follow-Up &amp; Outcome
            </h3>

            <div className="flex flex-col gap-1">
              <label htmlFor="next-visit-date" className="text-[12px] font-semibold text-on-surface">
                Next Visit Plan Date <span className="text-error">*</span>
              </label>
              <input
                id="next-visit-date"
                type="date"
                required
                value={nextVisitDate}
                onChange={(e) => {
                  setNextVisitDate(e.target.value);
                  if (validationErrors['next-visit-date']) {
                    setValidationErrors((prev) => {
                      const next = { ...prev };
                      delete next['next-visit-date'];
                      return next;
                    });
                  }
                }}
                className={`w-full px-3 py-2 rounded-lg border bg-surface-container-lowest text-[14px] text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary ${
                  validationErrors['next-visit-date'] ? 'border-error' : 'border-outline-variant'
                }`}
              />
              {validationErrors['next-visit-date'] ? (
                <p className="text-[11px] font-medium text-error mt-0.5">
                  {validationErrors['next-visit-date']}
                </p>
              ) : (
                <p className="text-[12px] text-on-warning-container flex items-center gap-1 mt-0.5">
                  <BellRing className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
                  Mandatory · Alert triggers 1 day prior
                </p>
              )}
            </div>

            <fieldset className="flex flex-col gap-1.5 pt-1">
              <legend className="text-[12px] font-semibold text-on-surface mb-1">
                Order Status
              </legend>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { value: 'no_order', label: 'No Order' },
                    { value: 'quotation_needed', label: 'Quotation' },
                    { value: 'order_confirmed', label: 'Confirmed' },
                  ] as const
                ).map((opt) => {
                  const selected = orderStatus === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-center gap-1 px-2 py-2.5 rounded-lg border text-[12px] font-semibold cursor-pointer text-center transition-colors ${
                        selected
                          ? 'border-primary bg-primary-container text-on-primary-container'
                          : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <input
                        type="radio"
                        name="order-status"
                        value={opt.value}
                        checked={selected}
                        onChange={() => {
                          setOrderStatus(opt.value);
                          if (!nextVisitDate) {
                            setNextVisitDate(getOffsetDateISO(1));
                          }
                        }}
                        className="sr-only"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>
        </main>

        {/* Sticky Bottom Action Bar */}
        <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface-container-lowest border-t border-outline-variant px-3 py-2.5 flex items-center justify-between gap-2">
          {canCloseLead && (
            <button
              type="button"
              onClick={handleCloseLead}
              className="px-3 py-2.5 rounded-lg border border-error bg-surface-container-lowest text-error text-[12px] font-semibold whitespace-nowrap cursor-pointer hover:bg-error-container"
            >
              Close Lead
            </button>
          )}

          {canAddVisit && (
            <button
              type="button"
              onClick={handleSaveVisit}
              className="px-3 py-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold whitespace-nowrap cursor-pointer hover:bg-surface-container-low"
            >
              Save Visit
            </button>
          )}

          {canAddQuote && (
            <button
              type="button"
              onClick={handleCreateQuotation}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-primary text-on-primary text-[12px] font-semibold whitespace-nowrap cursor-pointer hover:opacity-95"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create Quote</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
