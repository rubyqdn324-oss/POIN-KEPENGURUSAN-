import { LIMITS, PATTERNS, SUPER_ADMIN_EMAIL } from './constants';
import type { Organisasi, ViewerDivisi } from '../types';

export interface ParsedViewerRow {
  email: string;
  nama: string;
  organisasi: Organisasi;
  divisi: ViewerDivisi;
}

export interface BulkViewerParseResult {
  valid: ParsedViewerRow[];
  invalid: { line: number; raw: string; reason: string }[];
}

export function normalizeDangerPin(raw: string): string {
  return raw.trim();
}

export function validateDangerPin(raw: string): { valid: boolean; error?: string } {
  const normalized = normalizeDangerPin(raw);
  if (normalized.length < LIMITS.PIN_MIN) {
    return { valid: false, error: `PIN minimal ${LIMITS.PIN_MIN} karakter.` };
  }
  if (normalized.length > LIMITS.PIN_MAX) {
    return { valid: false, error: `PIN maksimal ${LIMITS.PIN_MAX} karakter.` };
  }
  return { valid: true };
}

export function formatCountdown(remainingMs: number): string {
  const safeSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function normalizeOrg(raw: string): Organisasi | null {
  const clean = raw.trim().toUpperCase();
  if (clean === 'OSIS') return 'OSIS';
  if (clean === 'MPK') return 'MPK';
  return null;
}

function normalizeViewerDivisi(raw: string, org: Organisasi): ViewerDivisi {
  const clean = raw.trim().toUpperCase();
  if (org === 'MPK') {
    if (clean === 'BPH' || clean === 'BPH MPK') return 'BPH';
    if (clean === '3A' || clean === 'KOMBID 3A' || clean === 'KOMISI BIDANG 3A') return '3A';
  }
  return 'Umum';
}

/**
 * Parses bulk viewer allowlist entries.
 * Format per line: email,nama,organisasi[,divisi]
 * Supports comma, semicolon, or tab delimiters.
 */
export function parseBulkViewerInput(rawText: string): BulkViewerParseResult {
  const lines = rawText.split(/\r?\n/);
  const seenEmails = new Set<string>();
  const valid: ParsedViewerRow[] = [];
  const invalid: { line: number; raw: string; reason: string }[] = [];

  lines.forEach((rawLine, index) => {
    const lineNum = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    const delimiter = trimmed.includes('\t') ? '\t' : trimmed.includes(';') ? ';' : ',';
    const parts = trimmed.split(delimiter).map((part) => part.trim());

    // Skip obvious CSV header rows
    if (lineNum === 1 && parts[0]?.toLowerCase() === 'email') {
      return;
    }

    const email = (parts[0] ?? '').toLowerCase();
    const nama = (parts[1] ?? '').slice(0, LIMITS.NAMA_MAX);
    const org = normalizeOrg(parts[2] ?? '');
    const rawDivisi = parts[3] ?? '';

    if (!PATTERNS.EMAIL.test(email) || email.length < LIMITS.EMAIL_MIN || email.length > LIMITS.EMAIL_MAX) {
      invalid.push({ line: lineNum, raw: trimmed, reason: 'Format email tidak valid.' });
      return;
    }
    if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
      invalid.push({ line: lineNum, raw: trimmed, reason: 'Akun Admin Utama tidak perlu ditambahkan.' });
      return;
    }
    if (!nama) {
      invalid.push({ line: lineNum, raw: trimmed, reason: 'Nama wajib diisi.' });
      return;
    }
    if (!org) {
      invalid.push({ line: lineNum, raw: trimmed, reason: 'Organisasi harus OSIS atau MPK.' });
      return;
    }
    if (seenEmails.has(email)) {
      invalid.push({ line: lineNum, raw: trimmed, reason: 'Email duplikat di daftar impor.' });
      return;
    }

    seenEmails.add(email);
    valid.push({
      email,
      nama,
      organisasi: org,
      divisi: normalizeViewerDivisi(rawDivisi, org),
    });
  });

  return { valid, invalid };
}
