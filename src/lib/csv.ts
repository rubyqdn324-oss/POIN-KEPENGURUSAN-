import type { Member, Organisasi, Violation } from '../types';
import { WARNING_META } from './constants';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  // Include UTF-8 BOM so Excel and Google Sheets render Indonesian characters properly
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportMembersToCsv(members: Member[], filenamePrefix = 'rekap-poin-osis-mpk'): void {
  const headers = [
    'No',
    'Nama Anggota',
    'Organisasi',
    'Jabatan / Divisi',
    'Kelas',
    'Periode',
    'Poin Awal',
    'Total Potongan',
    'Sisa Poin',
    'Jumlah Pelanggaran',
    'Status Warning',
  ];

  const rows = members.map((m, idx) => [
    idx + 1,
    m.nama,
    m.organisasi,
    m.jabatan,
    m.kelas,
    m.periode,
    m.poinAwal,
    m.totalPotongan > 0 ? -m.totalPotongan : 0,
    m.sisaPoin,
    m.jumlahPelanggaran,
    WARNING_META[m.statusWarning].label,
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  downloadCsvFile(`${filenamePrefix}-${dateTag}.csv`, headers, rows);
}

export function exportViolationsToCsv(violations: Violation[], filenamePrefix = 'riwayat-pelanggaran-osis-mpk'): void {
  const headers = [
    'No',
    'Tanggal',
    'Nama Anggota',
    'Organisasi',
    'Kelas',
    'Periode',
    'Kategori',
    'Pengurangan Poin',
    'Deskripsi Pelanggaran',
    'Catatan Tambahan',
    'Dicatat Oleh',
  ];

  const rows = violations.map((v, idx) => [
    idx + 1,
    v.tanggal,
    v.memberNama,
    v.organisasi,
    v.kelas,
    v.periode,
    v.kategori,
    -v.poinMinus,
    v.deskripsi,
    v.catatan ?? '',
    v.dicatatOleh,
  ]);

  const dateTag = new Date().toISOString().slice(0, 10);
  downloadCsvFile(`${filenamePrefix}-${dateTag}.csv`, headers, rows);
}

export interface ParsedMemberRow {
  nama: string;
  organisasi: Organisasi;
  jabatan: string;
  kelas: string;
  error?: string;
}

/**
 * Parse pasted TSV/CSV rows from Excel, Google Sheets, or plain comma-separated lines.
 * Format: Nama, Organisasi (OSIS/MPK), Jabatan, Kelas
 */
export function parseBulkMembersText(raw: string, defaultOrg: Organisasi = 'OSIS'): ParsedMemberRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const results: ParsedMemberRow[] = [];

  for (const line of lines) {
    // Detect separator (tab from Sheets/Excel paste, semicolon, or comma)
    const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const cols = line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ''));

    // Skip likely header row
    const firstLower = cols[0]?.toLowerCase() ?? '';
    if (firstLower === 'nama' || firstLower === 'nama anggota' || firstLower === 'no') {
      continue;
    }

    const nama = (cols[0] ?? '').slice(0, 100);
    if (!nama) continue;

    const rawOrg = (cols[1] ?? '').toUpperCase();
    const organisasi: Organisasi = rawOrg === 'MPK' ? 'MPK' : rawOrg === 'OSIS' ? 'OSIS' : defaultOrg;
    const jabatan = (cols[2] || 'Anggota').slice(0, 80);
    const kelas = (cols[3] || '-').slice(0, 30);

    let error: string | undefined;
    if (nama.length < 1) error = 'Nama wajib diisi';
    if (rawOrg && rawOrg !== 'OSIS' && rawOrg !== 'MPK') {
      error = `Organisasi "${cols[1]}" diset ke ${defaultOrg}`;
    }

    results.push({ nama, organisasi, jabatan, kelas, error });
  }

  return results;
}
