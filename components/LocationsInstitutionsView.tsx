'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Eye,
  MapPinPlus,
  Search,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useCrm } from './CrmContext';
import { ImportExcelModal } from './ImportExcelModal';
import { Institution } from '@/lib/types';

export function LocationsInstitutionsView() {
  const {
    locations,
    institutions,
    staff,
    addLocation,
    assignStaffToLocation,
    addInstitution,
    toggleInstitutionStatus,
    startPunchInVisit,
    can,
    isAdminAuth,
  } = useCrm();

  const canAddLocation = can('locations', 'add');
  const canEditLocation = can('locations', 'edit');
  const canAddVisit = can('visits', 'add');

  const [selectedLocId, setSelectedLocId] = useState<string>(locations[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  // Add Location modal
  const [addLocOpen, setAddLocOpen] = useState(false);
  const [newLocName, setNewLocName] = useState('');
  const [newLocCity, setNewLocCity] = useState('');
  const [newLocCode, setNewLocCode] = useState('');

  // Add School modal
  const [addSchoolOpen, setAddSchoolOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [schoolContact, setSchoolContact] = useState('');
  const [schoolDesig, setSchoolDesig] = useState('Principal');
  const [schoolPhone, setSchoolPhone] = useState('');
  const [schoolGstin, setSchoolGstin] = useState('');

  // Multi-staff assignment modal
  const [assignLocId, setAssignLocId] = useState<string | null>(null);
  const [assignSelectedStaff, setAssignSelectedStaff] = useState<string[]>([]);

  // Institution Academic/HOD Details modal
  const [detailInst, setDetailInst] = useState<Institution | null>(null);

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const selectedLoc = locations.find((l) => l.id === selectedLocId) ?? locations[0];

  const schoolsInZone = useMemo(() => {
    const q = search.trim().toLowerCase();
    return institutions.filter((i) => {
      if (selectedLoc && i.locationId !== selectedLoc.id) return false;
      if (!q) return true;
      return `${i.name} ${i.address} ${i.contactPerson} ${i.phone}`.toLowerCase().includes(q);
    });
  }, [institutions, selectedLoc, search]);

  const openCount = schoolsInZone.filter((i) => i.status === 'Open').length;
  const closedCount = schoolsInZone.filter((i) => i.status === 'Closed').length;

  const assignedStaffForSelected = useMemo(
    () =>
      selectedLoc ? staff.filter((s) => s.locationIds.includes(selectedLoc.id)) : [],
    [staff, selectedLoc]
  );

  const openAssignModal = (locId: string) => {
    setAssignLocId(locId);
    setAssignSelectedStaff(
      staff.filter((s) => s.locationIds.includes(locId)).map((s) => s.id)
    );
  };

  const handleSaveAssignment = () => {
    if (!assignLocId) return;
    assignStaffToLocation(assignLocId, assignSelectedStaff);
    setAssignLocId(null);
  };

  const handleCreateLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocName.trim()) return;
    const loc = addLocation(newLocName, newLocCity, newLocCode);
    setSelectedLocId(loc.id);
    setNewLocName('');
    setNewLocCity('');
    setNewLocCode('');
    setAddLocOpen(false);
  };

  const handleCreateSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoc || !schoolName.trim()) return;
    const res = addInstitution({
      name: schoolName.trim(),
      locationId: selectedLoc.id,
      address: schoolAddress.trim() || selectedLoc.city,
      contactPerson: schoolContact.trim() || 'Principal',
      designation: schoolDesig.trim() || 'Principal',
      phone: schoolPhone.trim() || '+91 ',
      gstin: schoolGstin.trim().toUpperCase(),
      subtitle: 'Added Manually',
    });
    if (res.ok) {
      setSchoolName('');
      setSchoolAddress('');
      setSchoolContact('');
      setSchoolPhone('');
      setSchoolGstin('');
      setAddSchoolOpen(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0">
      {/* Top Action Bar */}
      <header className="lg:sticky lg:top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search locations or schools..."
            aria-label="Search locations or schools"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-outline-variant bg-surface text-on-surface placeholder:text-on-surface-variant text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          {canAddLocation && (
            <>
              <button
                type="button"
                onClick={() => setAddLocOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] sm:text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
              >
                <MapPinPlus className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Add Location</span>
              </button>

              <button
                type="button"
                onClick={() => setAddSchoolOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-primary text-[12px] sm:text-[13px] font-semibold hover:bg-primary-container cursor-pointer whitespace-nowrap"
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Add School</span>
              </button>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Import Excel / CSV</span>
              </button>
            </>
          )}

          <div className="hidden sm:flex w-9 h-9 rounded-full bg-primary text-on-primary text-[13px] font-semibold items-center justify-center shrink-0">
            AK
          </div>
        </div>
      </header>

      <main className="p-4 sm:p-6 pb-16 flex flex-col gap-4 sm:gap-6 flex-1 min-w-0">
        <div>
          <h1 className="font-headline text-[22px] sm:text-[24px] leading-7 sm:leading-8 text-on-surface">
            Locations &amp; Institutions Management
          </h1>
          <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
            Organize regional territories, assign multiple field staff, and manage school directories
          </p>
        </div>

        {/* Split Panel: Left Locations (4) | Right Schools Table (8) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Left Panel: Locations List */}
          <div className="lg:col-span-4 min-w-0">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
              <header className="px-4 py-3 border-b border-outline-variant flex items-center justify-between gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-on-surface">
                  Locations
                </h2>
                <span className="text-[12px] font-semibold text-primary tabular-nums">
                  {locations.length} zones
                </span>
              </header>

              <div className="divide-y divide-outline-variant max-h-[260px] lg:max-h-none overflow-y-auto">
                {locations.map((loc) => {
                  const active = selectedLoc?.id === loc.id;
                  const count = institutions.filter((i) => i.locationId === loc.id).length;
                  const assigned = staff.filter((s) => s.locationIds.includes(loc.id));
                  return (
                    <div
                      key={loc.id}
                      onClick={() => setSelectedLocId(loc.id)}
                      className={`p-4 cursor-pointer transition-colors flex flex-col gap-2.5 ${
                        active ? 'bg-primary-container' : 'hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3
                            className={`text-[14px] font-semibold truncate ${
                              active ? 'text-on-primary-container' : 'text-on-surface'
                            }`}
                          >
                            {loc.name}
                          </h3>
                          <p className="text-[12px] text-on-surface-variant tabular-nums">
                            {count} School{count === 1 ? '' : 's'} &amp; Institutes · {loc.city}
                          </p>
                        </div>
                        {active && (
                          <span className="text-[11px] font-semibold text-on-emerald-container shrink-0">
                            Selected
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-2" aria-label="Assigned staff">
                          {assigned.slice(0, 3).map((st, idx) => (
                            <span
                              key={st.id}
                              className={`w-7 h-7 rounded-full text-[11px] font-semibold flex items-center justify-center ring-2 ring-surface-container-lowest ${
                                idx % 2 === 0
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-emerald-container text-on-emerald-container'
                              }`}
                              title={st.name}
                            >
                              {st.initials}
                            </span>
                          ))}
                          {assigned.length > 3 && (
                            <span className="w-7 h-7 rounded-full bg-surface-container-lowest text-primary border border-outline-variant text-[11px] font-semibold flex items-center justify-center ring-2 ring-surface-container-lowest">
                              +{assigned.length - 3}
                            </span>
                          )}
                          {assigned.length === 0 && (
                            <span className="text-[12px] text-on-surface-variant pl-2">
                              No staff assigned
                            </span>
                          )}
                        </div>
                        {canEditLocation && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openAssignModal(loc.id);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer whitespace-nowrap"
                          >
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Assign Staff</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Schools Table */}
          <div className="lg:col-span-8 min-w-0">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
              <header className="px-5 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    {selectedLoc?.name} — Schools &amp; Institutes
                  </h2>
                  <p className="text-[12px] text-on-surface-variant truncate">
                    {assignedStaffForSelected.length > 0
                      ? `Assigned to ${assignedStaffForSelected.map((s) => s.name).join(', ')}`
                      : 'No staff assigned to this location yet'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[12px] font-semibold tabular-nums shrink-0">
                  <span className="text-on-emerald-container">{openCount} Open</span>
                  <span className="text-on-surface-variant" aria-hidden="true">·</span>
                  <span className="text-on-surface-variant">{closedCount} Closed</span>
                </div>
              </header>

              {/* Mobile School Cards */}
              <div className="md:hidden divide-y divide-outline-variant">
                {schoolsInZone.map((inst) => {
                  const closer = inst.closedByStaffId
                    ? staffMap.get(inst.closedByStaffId)
                    : undefined;
                  return (
                    <div key={inst.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-on-surface leading-snug">
                            {inst.name}
                          </p>
                          <p className="text-[12px] text-on-surface-variant">{inst.address}</p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            inst.status === 'Open'
                              ? 'text-on-emerald-container'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {inst.status}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface tabular-nums">
                        {inst.contactPerson} · {inst.phone}
                      </p>
                      {closer && (
                        <p className="text-[11px] text-on-surface-variant">
                          Closed by {closer.name}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDetailInst(inst)}
                          className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-primary text-[12px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Details</span>
                        </button>
                        {inst.status === 'Open' && canAddVisit && (
                          <button
                            type="button"
                            onClick={() => startPunchInVisit(inst.id)}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-accent text-on-emerald text-[12px] font-semibold cursor-pointer"
                          >
                            Start Visit
                          </button>
                        )}
                        {(inst.status === 'Open' ? canEditLocation : isAdminAuth) && (
                          <button
                            type="button"
                            onClick={() => toggleInstitutionStatus(inst.id)}
                            className="flex-1 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface text-on-surface text-[12px] font-semibold cursor-pointer"
                          >
                            {inst.status === 'Open' ? 'Close Lead' : 'Reopen Lead'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {schoolsInZone.length === 0 && (
                  <div className="p-8 text-center text-[13px] text-on-surface-variant">
                    No schools match your search in this zone.
                  </div>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low border-b border-outline-variant">
                    <tr>
                      <th className="px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Name
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Address
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Contact Person
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Phone
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Status
                      </th>
                      <th className="px-3 py-2.5 text-[12px] font-semibold text-on-surface-variant">
                        Closed By
                      </th>
                      <th className="px-4 py-2.5 text-[12px] font-semibold text-on-surface-variant text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {schoolsInZone.map((inst) => {
                      const closer = inst.closedByStaffId
                        ? staffMap.get(inst.closedByStaffId)
                        : undefined;
                      return (
                        <tr key={inst.id} className="hover:bg-surface transition-colors">
                          <td className="px-4 py-3 text-[14px] font-semibold text-on-surface">
                            {inst.name}
                          </td>
                          <td className="px-3 py-3 text-[12px] text-on-surface-variant max-w-[200px]">
                            {inst.address}
                          </td>
                          <td className="px-3 py-3 text-[13px] text-on-surface whitespace-nowrap">
                            {inst.contactPerson}
                          </td>
                          <td className="px-3 py-3 font-mono text-[12px] text-on-surface tabular-nums whitespace-nowrap">
                            {inst.phone}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`text-[12px] font-semibold ${
                                inst.status === 'Open'
                                  ? 'text-on-emerald-container'
                                  : 'text-on-surface-variant'
                              }`}
                            >
                              {inst.status}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-[13px] text-on-surface whitespace-nowrap">
                            {closer?.name ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailInst(inst)}
                                title="View Principal, HOD & Student Details"
                                className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-primary text-[12px] font-semibold hover:bg-primary-container inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Details</span>
                              </button>
                              {(inst.status === 'Open' ? canEditLocation : isAdminAuth) && (
                                <button
                                  type="button"
                                  onClick={() => toggleInstitutionStatus(inst.id)}
                                  className="px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface text-[12px] font-semibold hover:bg-surface-container-low cursor-pointer"
                                >
                                  {inst.status === 'Open' ? 'Close' : 'Reopen'}
                                </button>
                              )}
                              {inst.status === 'Open' && canAddVisit && (
                                <button
                                  type="button"
                                  onClick={() => startPunchInVisit(inst.id)}
                                  className="px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container text-[12px] font-semibold hover:bg-primary hover:text-on-primary cursor-pointer"
                                >
                                  Visit
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {schoolsInZone.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-[13px] text-on-surface-variant">
                          No schools added to this zone yet. Add one manually or import a CSV/Excel sheet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Import Excel/CSV Modal */}
      {selectedLoc && (
        <ImportExcelModal
          open={importOpen}
          locationId={selectedLoc.id}
          locationName={selectedLoc.name}
          onClose={() => setImportOpen(false)}
        />
      )}

      {/* Add Location Modal */}
      {addLocOpen && (
        <div className="fixed inset-0 z-40 bg-on-surface/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateLocation}
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden"
          >
            <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-[20px] text-on-surface">Add Location Zone</h2>
              <button
                type="button"
                onClick={() => setAddLocOpen(false)}
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-on-surface">Zone / Area Name</label>
                <input
                  type="text"
                  required
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder="e.g. Noida Sector 62"
                  className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-on-surface">City</label>
                  <input
                    type="text"
                    value={newLocCity}
                    onChange={(e) => setNewLocCity(e.target.value)}
                    placeholder="Noida"
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-on-surface">Zone Code</label>
                  <input
                    type="text"
                    value={newLocCode}
                    onChange={(e) => setNewLocCode(e.target.value)}
                    placeholder="UP-NOI"
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 font-mono text-[13px] uppercase focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddLocOpen(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Save Location
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Add School Modal */}
      {addSchoolOpen && selectedLoc && (
        <div className="fixed inset-0 z-40 bg-on-surface/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSchool}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden"
          >
            <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[20px] text-on-surface">Add School Manually</h2>
                <p className="text-[12px] text-on-surface-variant">Adding to {selectedLoc.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setAddSchoolOpen(false)}
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-6 flex flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-on-surface">Institution Name</label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="e.g. Ryan International School"
                  className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-on-surface">Address</label>
                <input
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  placeholder="Street, Landmark, City"
                  className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-on-surface">Contact Person</label>
                  <input
                    type="text"
                    value={schoolContact}
                    onChange={(e) => setSchoolContact(e.target.value)}
                    placeholder="Principal / Director"
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-on-surface">Designation</label>
                  <input
                    type="text"
                    value={schoolDesig}
                    onChange={(e) => setSchoolDesig(e.target.value)}
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-[14px] focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-on-surface">Phone</label>
                  <input
                    type="tel"
                    value={schoolPhone}
                    onChange={(e) => setSchoolPhone(e.target.value)}
                    placeholder="+91 98370 00000"
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 font-mono text-[13px] focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-on-surface">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={schoolGstin}
                    onChange={(e) => setSchoolGstin(e.target.value)}
                    placeholder="09AABC..."
                    className="rounded-lg border border-outline-variant bg-surface px-3 py-2 font-mono text-[13px] uppercase focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddSchoolOpen(false)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Add Institution
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Assign Multi-Staff Modal */}
      {assignLocId && (
        <div className="fixed inset-0 z-40 bg-on-surface/40 flex items-center justify-center p-4">
          <section className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden">
            <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[20px] text-on-surface">Assign Multi-Staff</h2>
                <p className="text-[12px] text-on-surface-variant">
                  {locations.find((l) => l.id === assignLocId)?.name} — multiple reps share this zone
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignLocId(null)}
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-6 flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
              {staff.map((st) => {
                const checked = assignSelectedStaff.includes(st.id);
                return (
                  <label
                    key={st.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'border-primary bg-primary-container'
                        : 'border-outline-variant bg-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAssignSelectedStaff((prev) =>
                            prev.includes(st.id)
                              ? prev.filter((x) => x !== st.id)
                              : [...prev, st.id]
                          )
                        }
                        className="accent-primary rounded"
                      />
                      <div>
                        <p className="text-[13px] font-semibold text-on-surface">{st.name}</p>
                        <p className="text-[12px] text-on-surface-variant">{st.role}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-on-surface-variant">
                      {st.active ? 'Active' : 'Inactive'}
                    </span>
                  </label>
                );
              })}
            </div>
            <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignLocId(null)}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAssignment}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Save Assignment
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Institution Collected Details Modal */}
      {detailInst && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-4">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg bg-surface-container-lowest rounded-xl border border-outline-variant shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-headline text-[20px] text-on-surface truncate">
                  {detailInst.name}
                </h2>
                <p className="text-[12px] text-on-surface-variant truncate">
                  {detailInst.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailInst(null)}
                aria-label="Close details modal"
                className="w-8 h-8 rounded-lg border border-outline-variant inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-6 overflow-y-auto flex flex-col gap-5 text-[13px]">
              {/* Principal / Chair Person */}
              <div className="rounded-lg border border-outline-variant bg-surface p-3.5 flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                  Principal / Chair Person
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-on-surface">
                    {detailInst.principalName || detailInst.contactPerson || '—'}
                  </span>
                  <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                    {detailInst.principalMobile || detailInst.phone || '—'}
                  </span>
                </div>
              </div>

              {/* HOD Contacts */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface">
                  HOD Details
                </span>
                {detailInst.hods && detailInst.hods.some((h) => h.name || h.mobile) ? (
                  <div className="divide-y divide-outline-variant border border-outline-variant rounded-lg overflow-hidden">
                    {detailInst.hods
                      .filter((h) => h.name || h.mobile)
                      .map((hod) => (
                        <div
                          key={hod.id}
                          className="px-3.5 py-2.5 bg-surface-container-lowest flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-on-surface truncate">
                              HOD {hod.subject}
                            </p>
                            <p className="text-[12px] text-on-surface-variant truncate">
                              {hod.name || '—'}
                            </p>
                          </div>
                          <span className="font-mono text-[12px] text-on-surface tabular-nums shrink-0">
                            {hod.mobile || '—'}
                          </span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-on-surface-variant italic">
                    No HOD details captured yet. Staff will collect these on the next visit.
                  </p>
                )}
              </div>

              {/* Student Counts Streamwise */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-on-surface">
                    Student No — Streamwise
                  </span>
                  {detailInst.studentCounts && detailInst.studentCounts.length > 0 && (
                    <span className="text-[12px] font-semibold text-primary tabular-nums">
                      Total:{' '}
                      {detailInst.studentCounts.reduce(
                        (sum, s) => sum + (s.count || 0),
                        0
                      )}
                    </span>
                  )}
                </div>
                {detailInst.studentCounts && detailInst.studentCounts.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {detailInst.studentCounts.map((s) => (
                      <div
                        key={s.stream}
                        className="px-3 py-2 rounded-lg border border-outline-variant bg-surface flex items-center justify-between gap-2"
                      >
                        <span className="text-on-surface-variant truncate">
                          {s.stream}
                        </span>
                        <span className="font-semibold text-on-surface tabular-nums">
                          {s.count}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-on-surface-variant italic">
                    No student strength data recorded yet.
                  </p>
                )}
              </div>
            </div>

            <footer className="px-6 py-3 border-t border-outline-variant bg-surface flex justify-end">
              <button
                type="button"
                onClick={() => setDetailInst(null)}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
