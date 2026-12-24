import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MEMBER_FILTERS,
  detectPointRangePreset,
  filterAndSortMembers,
  getUniqueSortedKelas,
  hasActiveMemberFilters,
  isPointRangeInverted,
  parsePointBound,
} from './memberFilter';
import type { Member } from '../types';

const makeMember = (overrides: Partial<Member> & Pick<Member, 'id' | 'nama' | 'kelas' | 'sisaPoin'>): Member => ({
  ownerId: 'admin',
  organisasi: 'OSIS',
  jabatan: 'Anggota',
  periode: '2026/2027',
  poinAwal: 100,
  totalPotongan: 100 - overrides.sisaPoin,
  jumlahPelanggaran: overrides.sisaPoin < 100 ? 1 : 0,
  statusWarning:
    overrides.sisaPoin < 40
      ? 'Hitam'
      : overrides.sisaPoin < 60
        ? 'Merah'
        : overrides.sisaPoin < 80
          ? 'Kuning'
          : 'Aman',
  ...overrides,
});

const SAMPLE: Member[] = [
  makeMember({ id: '1', nama: 'Budi', kelas: 'XI-2', sisaPoin: 100, organisasi: 'OSIS' }),
  makeMember({ id: '2', nama: 'Alya', kelas: 'X-10', sisaPoin: 76, organisasi: 'MPK' }),
  makeMember({ id: '3', nama: 'Citra', kelas: 'X-2', sisaPoin: 52, organisasi: 'OSIS' }),
  makeMember({ id: '4', nama: 'Deni', kelas: 'xi-2', sisaPoin: 32, organisasi: 'MPK' }),
  makeMember({ id: '5', nama: 'Eka', kelas: '-', sisaPoin: 88, organisasi: 'MPK' }),
];

test('getUniqueSortedKelas deduplicates case-insensitively and sorts naturally', () => {
  assert.deepEqual(getUniqueSortedKelas(SAMPLE), ['-', 'X-2', 'X-10', 'XI-2']);
});

test('parsePointBound handles empty, out-of-range, and invalid inputs', () => {
  assert.equal(parsePointBound(''), null);
  assert.equal(parsePointBound('  '), null);
  assert.equal(parsePointBound('abc'), null);
  assert.equal(parsePointBound('-5'), 0);
  assert.equal(parsePointBound('150'), 100);
  assert.equal(parsePointBound('79.6'), 80);
  assert.equal(parsePointBound('60'), 60);
});

test('filterAndSortMembers filters by kelas case-insensitively', () => {
  const result = filterAndSortMembers(
    SAMPLE,
    { ...DEFAULT_MEMBER_FILTERS, kelasFilter: 'XI-2' },
    'nama',
    'asc',
  );
  assert.deepEqual(
    result.map((m) => m.nama),
    ['Budi', 'Deni'],
  );
});

test('filterAndSortMembers filters by inclusive sisa poin range', () => {
  const range = filterAndSortMembers(
    SAMPLE,
    { ...DEFAULT_MEMBER_FILTERS, minSisaPoin: 52, maxSisaPoin: 88 },
    'sisaPoin',
    'asc',
  );
  assert.deepEqual(
    range.map((m) => m.nama),
    ['Citra', 'Alya', 'Eka'],
  );

  const onlyMin = filterAndSortMembers(
    SAMPLE,
    { ...DEFAULT_MEMBER_FILTERS, minSisaPoin: 80 },
    'sisaPoin',
    'desc',
  );
  assert.deepEqual(
    onlyMin.map((m) => m.nama),
    ['Budi', 'Eka'],
  );

  const onlyMax = filterAndSortMembers(
    SAMPLE,
    { ...DEFAULT_MEMBER_FILTERS, maxSisaPoin: 52 },
    'sisaPoin',
    'asc',
  );
  assert.deepEqual(
    onlyMax.map((m) => m.nama),
    ['Deni', 'Citra'],
  );
});

test('filterAndSortMembers combines kelas, org, search, and sisa poin range', () => {
  const result = filterAndSortMembers(
    SAMPLE,
    {
      ...DEFAULT_MEMBER_FILTERS,
      orgFilter: 'MPK',
      kelasFilter: 'XI-2',
      minSisaPoin: 0,
      maxSisaPoin: 40,
      search: 'den',
    },
    'sisaPoin',
    'asc',
  );
  assert.deepEqual(
    result.map((m) => m.id),
    ['4'],
  );
});

test('preset detection, inverted range check, and active filter check work', () => {
  assert.equal(detectPointRangePreset(null, null), 'semua');
  assert.equal(detectPointRangePreset(80, 100), 'aman');
  assert.equal(detectPointRangePreset(60, 79), 'kuning');
  assert.equal(detectPointRangePreset(40, 59), 'merah');
  assert.equal(detectPointRangePreset(0, 39), 'hitam');
  assert.equal(detectPointRangePreset(50, 90), 'kustom');

  assert.equal(isPointRangeInverted(80, 40), true);
  assert.equal(isPointRangeInverted(40, 80), false);
  assert.equal(isPointRangeInverted(40, null), false);

  assert.equal(hasActiveMemberFilters(DEFAULT_MEMBER_FILTERS), false);
  assert.equal(hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, kelasFilter: 'X-2' }), true);
  assert.equal(hasActiveMemberFilters({ ...DEFAULT_MEMBER_FILTERS, maxSisaPoin: 79 }), true);
});
