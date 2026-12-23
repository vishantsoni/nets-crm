'use client';

import React, { useRef, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { CloudUpload, Download, X } from 'lucide-react';
import { useCrm } from './CrmContext';
import { downloadCSV } from '@/lib/format';

interface ImportExcelModalProps {
  open: boolean;
  locationId: string;
  locationName: string;
  onClose: () => void;
}

interface ParsedRow {
  name: string;
  address: string;
  contactPerson: string;
  phone: string;
  designation?: string;
}

const DEFAULT_SAMPLE_ROWS: ParsedRow[] = [
  {
    name: 'Dewan Public School',
    address: '220 West End Road, Meerut',
    contactPerson: 'Dr. Alok Verma',
    phone: '+91 98370 14210',
  },
  {
    name: 'Translam Academy International',
    address: 'Mawana Road, Rajpura, Meerut',
    contactPerson: 'Mr. Dheeraj Arya',
    phone: '+91 94127 81203',
  },
  {
    name: 'Gargi Girls School',
    address: 'Ganga Nagar Extension, Meerut',
    contactPerson: 'Mrs. Anupama Sharma',
    phone: '+91 98372 44012',
  },
  {
    name: 'Bijnor Public School',
    address: 'Meerut-Pauri Highway, Meerut',
    contactPerson: 'Dr. R.S. Chaudhary',
    phone: '+91 97601 33418',
  },
];

function extractValue(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find(
      (k) => k.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === cand
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return '';
}

function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim().length > 0)) rows.push(row);
  return rows;
}

function rowsToObjects(rows: Array<Array<unknown>>): Array<Record<string, unknown>> {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h, idx) => {
    const label = h === null || h === undefined ? '' : String(h).trim();
    return label || `Column_${idx + 1}`;
  });
  const out: Array<Record<string, unknown>> = [];
  for (let r = 1; r < rows.length; r++) {
    const current = rows[r];
    if (!current || current.every((c) => c === null || c === undefined || String(c).trim() === '')) {
      continue;
    }
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = current[idx] ?? '';
    });
    out.push(obj);
  }
  return out;
}

export function ImportExcelModal({
  open,
  locationId,
  locationName,
  onClose,
}: ImportExcelModalProps) {
  const { bulkImportInstitutions, showToast } = useCrm();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [filename, setFilename] = useState<string>('sample_schools_preview.csv');
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([
    'School_Name',
    'Full_Address',
    'Contact_Person',
    'Mobile_No',
  ]);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>(DEFAULT_SAMPLE_ROWS);
  const [dragging, setDragging] = useState(false);

  if (!open) return null;

  const parseFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      let matrix: Array<Array<unknown>>;
      if (lower.endsWith('.csv')) {
        const text = await file.text();
        matrix = parseCsvText(text.replace(/^\uFEFF/, ''));
      } else {
        matrix = await readSheet(file);
      }
      const json = rowsToObjects(matrix);
      if (!json.length) {
        showToast('The uploaded file contains no data rows.', 'warning');
        return;
      }
      setFilename(file.name);
      setDetectedHeaders(Object.keys(json[0]).slice(0, 6));
      const mapped: ParsedRow[] = json
        .map((r) => ({
          name: extractValue(r, ['schoolname', 'institutionname', 'name', 'school', 'college']),
          address: extractValue(r, ['fulladdress', 'streetaddress', 'address', 'location']),
          contactPerson: extractValue(r, [
            'contactperson',
            'principalcontact',
            'principal',
            'personname',
            'contact',
          ]),
          phone: extractValue(r, ['mobileno', 'phone', 'mobile', 'contactno', 'phonenumber']),
          designation: extractValue(r, ['designation', 'role']),
        }))
        .filter((r) => r.name.length > 0);
      if (!mapped.length) {
        showToast('Could not detect school name column. Please use the sample template.', 'warning');
        return;
      }
      setParsedRows(mapped);
      showToast(`Detected ${mapped.length} rows from ${file.name}`, 'info');
    } catch {
      showToast('Failed to read file. Please upload a valid .xlsx or .csv file.', 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void parseFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void parseFile(file);
  };

  const handleDownloadTemplate = () => {
    downloadCSV(
      'nets_schools_import_template.csv',
      ['School_Name', 'Full_Address', 'Contact_Person', 'Mobile_No', 'Designation'],
      [
        ['Translam Academy International', 'Mawana Road, Meerut', 'Mr. Dheeraj Arya', '+91 94127 81203', 'Principal'],
        ['Gargi Girls School', 'Ganga Nagar, Meerut', 'Mrs. Anupama Sharma', '+91 98372 44012', 'Director'],
      ]
    );
    showToast('Downloaded sample CSV template');
  };

  const handleConfirm = () => {
    bulkImportInstitutions(locationId, parsedRows);
    onClose();
  };

  const sampleFirst = parsedRows[0] ?? DEFAULT_SAMPLE_ROWS[0];

  return (
    <div className="fixed inset-0 z-40 bg-on-surface/40 flex items-center justify-center p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-heading"
        className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <header className="px-6 py-4 border-b border-outline-variant flex items-center justify-between gap-3">
          <div>
            <h2 id="import-heading" className="font-headline text-[20px] leading-7 text-on-surface">
              Import Excel / CSV
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Bulk upload schools and institutions into {locationName} (duplicates skipped automatically)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Import modal"
            className="w-8 h-8 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-6 flex flex-col gap-4 overflow-y-auto">
          {/* Drag-and-Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center flex flex-col items-center gap-2 cursor-pointer transition-colors ${
              dragging
                ? 'border-primary bg-primary-container'
                : 'border-primary bg-surface hover:bg-primary-container/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <span className="w-11 h-11 rounded-full bg-primary-container text-primary inline-flex items-center justify-center">
              <CloudUpload className="w-5 h-5" />
            </span>
            <p className="text-[14px] font-semibold text-on-surface">
              Drag &amp; drop your .xlsx or .csv file here, or click to browse
            </p>
            <p className="text-[12px] text-on-surface-variant">
              Loaded: <span className="font-mono text-on-surface">{filename}</span> ({parsedRows.length} rows detected)
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDownloadTemplate();
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline cursor-pointer mt-1"
            >
              <Download className="w-4 h-4" />
              <span>Download Sample Template (.csv)</span>
            </button>
          </div>

          {/* Column Preview Mapping */}
          <div className="border border-outline-variant rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
              <span className="text-[13px] font-semibold text-on-surface">
                Column Preview Mapping
              </span>
              <span className="text-[12px] font-semibold text-on-emerald-container">
                {Math.min(4, detectedHeaders.length)} / 4 Matched
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface border-b border-outline-variant">
                  <tr>
                    <th className="px-4 py-2 text-[12px] font-semibold text-on-surface-variant">
                      Spreadsheet Column
                    </th>
                    <th className="px-4 py-2 text-[12px] font-semibold text-on-surface-variant">
                      CRM Field
                    </th>
                    <th className="px-4 py-2 text-[12px] font-semibold text-on-surface-variant">
                      Sample Value (Row 1)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-on-surface">
                      {detectedHeaders[0] || 'School_Name'}
                    </td>
                    <td className="px-4 py-2.5 text-[12px] font-semibold text-on-emerald-container">
                      Name
                    </td>
                    <td className="px-4 py-2.5 text-[12px] text-on-surface-variant">
                      {sampleFirst.name}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-on-surface">
                      {detectedHeaders[1] || 'Full_Address'}
                    </td>
                    <td className="px-4 py-2.5 text-[12px] font-semibold text-on-emerald-container">
                      Address
                    </td>
                    <td className="px-4 py-2.5 text-[12px] text-on-surface-variant">
                      {sampleFirst.address}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-on-surface">
                      {detectedHeaders[2] || 'Contact_Person'}
                    </td>
                    <td className="px-4 py-2.5 text-[12px] font-semibold text-on-emerald-container">
                      Contact Person
                    </td>
                    <td className="px-4 py-2.5 text-[12px] text-on-surface-variant">
                      {sampleFirst.contactPerson}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-on-surface">
                      {detectedHeaders[3] || 'Mobile_No'}
                    </td>
                    <td className="px-4 py-2.5 text-[12px] font-semibold text-on-emerald-container">
                      Phone
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-on-surface-variant tabular-nums">
                      {sampleFirst.phone}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <footer className="px-6 py-4 border-t border-outline-variant bg-surface flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-semibold hover:bg-surface-container-low cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 cursor-pointer"
          >
            Import {parsedRows.length} School{parsedRows.length === 1 ? '' : 's'}
          </button>
        </footer>
      </section>
    </div>
  );
}
