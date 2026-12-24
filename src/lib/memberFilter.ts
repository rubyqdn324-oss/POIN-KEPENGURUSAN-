import type { Member, MemberSortField, Organisasi, SortDirection, StatusWarning } from '../types';

export type PointRangePresetId = 'semua' | 'aman' | 'kuning' | 'merah' | 'hitam' | 'kustom';

export interface PointRangePreset {
  id: Exclude<PointRangePresetId, 'kustom'>;
  label: string;
  min: number | null;
  max: number | null;
}

export const POINT_RANGE_PRESETS: PointRangePreset[] = [
  { id: 'semua', label: 'Semua Poin', min: null, max: null },
  { id: 'aman', label: '80–100 (Aman)', min: 80, max: 100 },
  { id: 'kuning', label: '60–79 (Kuning)', min: 60, max: 79 },
  { id: 'merah', label: '40–59 (Merah)', min: 40, max: 59 },
  { id: 'hitam', label: '0–39 (Hitam)', min: 0, max: 39 },
];

export interface MemberFilterCriteria {
  search: string;
  orgFilter: 'Semua' | Organisasi;
  statusFilter: 'Semua' | StatusWarning;
  periodeFilter: string;
  kelasFilter: string;
  minSisaPoin: number | null;
  maxSisaPoin: number | null;
}

export const DEFAULT_MEMBER_FILTERS: MemberFilterCriteria = {
  search: '',
  orgFilter: 'Semua',
  statusFilter: 'Semua',
  periodeFilter: 'Semua',
  kelasFilter: 'Semua',
  minSisaPoin: null,
  maxSisaPoin: null,
};

export function getUniqueSortedKelas(members: Pick<Member, 'kelas'>[]): string[] {
  const seen = new Map<string, string>();
  for (const m of members) {
    const trimmed = (m.kelas ?? '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' }),
  );
}

export function parsePointBound(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed);
  return Math.max(0, Math.min(100, rounded));
}

export function detectPointRangePreset(
  minSisaPoin: number | null,
  maxSisaPoin: number | null,
): PointRangePresetId {
  for (const preset of POINT_RANGE_PRESETS) {
    if (preset.min === minSisaPoin && preset.max === maxSisaPoin) {
      return preset.id;
    }
  }
  return 'kustom';
}

export function isPointRangeInverted(
  minSisaPoin: number | null,
  maxSisaPoin: number | null,
): boolean {
  return minSisaPoin !== null && maxSisaPoin !== null && minSisaPoin > maxSisaPoin;
}

export function hasActiveMemberFilters(criteria: MemberFilterCriteria): boolean {
  return (
    criteria.search.trim().length > 0 ||
    criteria.orgFilter !== 'Semua' ||
    criteria.statusFilter !== 'Semua' ||
    criteria.periodeFilter !== 'Semua' ||
    criteria.kelasFilter !== 'Semua' ||
    criteria.minSisaPoin !== null ||
    criteria.maxSisaPoin !== null
  );
}

export function filterAndSortMembers(
  members: Member[],
  criteria: MemberFilterCriteria,
  sortField: MemberSortField,
  sortDir: SortDirection,
): Member[] {
  const q = criteria.search.trim().toLowerCase();
  const kelasKey = criteria.kelasFilter.trim().toLowerCase();

  const rows = members.filter((m) => {
    if (criteria.orgFilter !== 'Semua' && m.organisasi !== criteria.orgFilter) return false;
    if (criteria.statusFilter !== 'Semua' && m.statusWarning !== criteria.statusFilter) return false;
    if (criteria.periodeFilter !== 'Semua' && m.periode !== criteria.periodeFilter) return false;
    if (criteria.kelasFilter !== 'Semua') {
      if ((m.kelas ?? '').trim().toLowerCase() !== kelasKey) return false;
    }
    if (criteria.minSisaPoin !== null && m.sisaPoin < criteria.minSisaPoin) return false;
    if (criteria.maxSisaPoin !== null && m.sisaPoin > criteria.maxSisaPoin) return false;
    if (q) {
      const hay = `${m.nama} ${m.organisasi} ${m.jabatan} ${m.kelas}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  rows.sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case 'nama':
        cmp = a.nama.localeCompare(b.nama, 'id');
        break;
      case 'organisasi':
        cmp = a.organisasi.localeCompare(b.organisasi, 'id');
        break;
      case 'kelas':
        cmp = a.kelas.localeCompare(b.kelas, 'id', { numeric: true, sensitivity: 'base' });
        break;
      case 'sisaPoin':
        cmp = a.sisaPoin - b.sisaPoin;
        break;
      case 'totalPotongan':
        cmp = a.totalPotongan - b.totalPotongan;
        break;
      case 'jumlahPelanggaran':
        cmp = a.jumlahPelanggaran - b.jumlahPelanggaran;
        break;
    }
    if (cmp === 0) cmp = a.nama.localeCompare(b.nama, 'id');
    return sortDir === 'asc' ? cmp : -cmp;
  });

  return rows;
}
