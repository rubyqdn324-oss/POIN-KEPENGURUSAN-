import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronRight,
  Download,
  Plus,
  RotateCcw,
  Search,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  OFFICIAL_ROSTER_COUNTS,
  WARNING_META,
  getFlatJabatanOptionsForOrg,
  getJabatanGroupsForOrg,
} from '../lib/constants';
import { exportMembersToCsv } from '../lib/csv';
import {
  DEFAULT_MEMBER_FILTERS,
  POINT_RANGE_PRESETS,
  detectPointRangePreset,
  filterAndSortMembers,
  getUniqueSortedKelas,
  hasActiveMemberFilters,
  isPointRangeInverted,
  parsePointBound,
  type PointRangePresetId,
} from '../lib/memberFilter';
import { PointBar, WarningStatusBadge } from './StatusIndicator';
import type { Member, MemberSortField, Organisasi, SortDirection, StatusWarning } from '../types';

interface MembersSheetViewProps {
  members: Member[];
  isLoading: boolean;
  canEdit: boolean;
  missingRosterCount: number;
  onAddMember: () => void;
  onImportMembers: () => void;
  onLoadOfficialRoster: () => void;
  isLoadingRoster: boolean;
  onSelectMember: (member: Member) => void;
  onQuickViolation: (member: Member) => void;
  onUpdateMemberJabatan: (member: Member, nextJabatan: string) => Promise<void>;
  initialStatusFilter?: StatusWarning | 'Semua';
  visibleOrgs?: Organisasi[];
}

export function MembersSheetView({
  members,
  isLoading,
  canEdit,
  missingRosterCount,
  onAddMember,
  onImportMembers,
  onLoadOfficialRoster,
  isLoadingRoster,
  onSelectMember,
  onQuickViolation,
  onUpdateMemberJabatan,
  visibleOrgs = ['OSIS', 'MPK'],
}: MembersSheetViewProps) {
  const [savingJabatanId, setSavingJabatanId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState<'Semua' | Organisasi>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | StatusWarning>('Semua');
  const [periodeFilter, setPeriodeFilter] = useState<string>('Semua');
  const [kelasFilter, setKelasFilter] = useState<string>('Semua');
  const [minPoinInput, setMinPoinInput] = useState<string>('');
  const [maxPoinInput, setMaxPoinInput] = useState<string>('');
  const [sortField, setSortField] = useState<MemberSortField>('sisaPoin');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const isSingleOrg = visibleOrgs.length === 1;
  const effectiveOrgFilter: 'Semua' | Organisasi = isSingleOrg ? visibleOrgs[0] : orgFilter;

  const availablePeriodes = useMemo(() => {
    const set = new Set(members.map((m) => m.periode).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [members]);

  const availableKelas = useMemo(() => getUniqueSortedKelas(members), [members]);

  const minSisaPoin = useMemo(() => parsePointBound(minPoinInput), [minPoinInput]);
  const maxSisaPoin = useMemo(() => parsePointBound(maxPoinInput), [maxPoinInput]);
  const activePointPreset = useMemo(
    () => detectPointRangePreset(minSisaPoin, maxSisaPoin),
    [minSisaPoin, maxSisaPoin],
  );
  const rangeInverted = isPointRangeInverted(minSisaPoin, maxSisaPoin);

  const filterCriteria = useMemo(
    () => ({
      search,
      orgFilter: effectiveOrgFilter,
      statusFilter,
      periodeFilter,
      kelasFilter,
      minSisaPoin,
      maxSisaPoin,
    }),
    [search, effectiveOrgFilter, statusFilter, periodeFilter, kelasFilter, minSisaPoin, maxSisaPoin],
  );

  const filtersActive = useMemo(
    () =>
      hasActiveMemberFilters({
        ...filterCriteria,
        orgFilter: isSingleOrg ? 'Semua' : orgFilter,
      }),
    [filterCriteria, isSingleOrg, orgFilter],
  );

  const resetAllFilters = () => {
    setSearch(DEFAULT_MEMBER_FILTERS.search);
    setOrgFilter(DEFAULT_MEMBER_FILTERS.orgFilter);
    setStatusFilter(DEFAULT_MEMBER_FILTERS.statusFilter);
    setPeriodeFilter(DEFAULT_MEMBER_FILTERS.periodeFilter);
    setKelasFilter(DEFAULT_MEMBER_FILTERS.kelasFilter);
    setMinPoinInput('');
    setMaxPoinInput('');
  };

  const handlePointPresetChange = (presetId: PointRangePresetId) => {
    if (presetId === 'kustom') return;
    const preset = POINT_RANGE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMinPoinInput(preset.min === null ? '' : String(preset.min));
    setMaxPoinInput(preset.max === null ? '' : String(preset.max));
  };

  const counts = useMemo(() => {
    const base =
      effectiveOrgFilter === 'Semua'
        ? members
        : members.filter((m) => m.organisasi === effectiveOrgFilter);
    return {
      total: base.length,
      aman: base.filter((m) => m.statusWarning === 'Aman').length,
      kuning: base.filter((m) => m.statusWarning === 'Kuning').length,
      merah: base.filter((m) => m.statusWarning === 'Merah').length,
      hitam: base.filter((m) => m.statusWarning === 'Hitam').length,
    };
  }, [members, effectiveOrgFilter]);

  const filtered = useMemo(
    () => filterAndSortMembers(members, filterCriteria, sortField, sortDir),
    [members, filterCriteria, sortField, sortDir],
  );

  const toggleSort = (field: MemberSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'nama' || field === 'organisasi' || field === 'kelas' ? 'asc' : 'asc');
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-cream-200 h-14 animate-pulse bg-cream-50" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="px-5 h-11 border-b border-cream-100 flex items-center gap-4">
            <div className="h-3.5 w-6 bg-cream-200 rounded animate-pulse" />
            <div className="h-3.5 w-44 bg-cream-200 rounded animate-pulse" />
            <div className="h-3.5 w-16 bg-cream-100 rounded animate-pulse" />
            <div className="h-3.5 w-28 bg-cream-100 rounded animate-pulse ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <div className="bg-white border border-cream-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-cream-900">
          {canEdit ? 'Daftar Anggota OSIS & MPK Siap Dimuat' : 'Belum Ada Data Anggota'}
        </h2>
        <p className="text-sm text-cream-600 mt-2 max-w-md mx-auto leading-relaxed">
          {canEdit ? (
            <>
              Data <strong className="font-mono tabular-nums text-cream-900">{OFFICIAL_ROSTER_COUNTS.total}</strong> anggota (
              <strong className="font-mono tabular-nums text-cream-900">{OFFICIAL_ROSTER_COUNTS.mpk}</strong> MPK dan{' '}
              <strong className="font-mono tabular-nums text-cream-900">{OFFICIAL_ROSTER_COUNTS.osis}</strong> OSIS) sudah
              disiapkan dengan modal awal masing-masing 100 poin (Status Aman).
            </>
          ) : (
            `Admin belum menambahkan daftar anggota ${isSingleOrg ? visibleOrgs[0] : 'OSIS & MPK'}. Silakan cek kembali beberapa saat lagi.`
          )}
        </p>
        {canEdit && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLoadOfficialRoster}
              disabled={isLoadingRoster}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 transition-colors disabled:opacity-60"
            >
              <Users className="w-4 h-4" />
              {isLoadingRoster
                ? 'Memuat 65 Anggota...'
                : `Muat ${OFFICIAL_ROSTER_COUNTS.total} Anggota (${OFFICIAL_ROSTER_COUNTS.mpk} MPK · ${OFFICIAL_ROSTER_COUNTS.osis} OSIS)`}
            </button>
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white text-cream-800 border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:border-burgundy-200 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Tambah Manual
            </button>
            <button
              type="button"
              onClick={onImportMembers}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white text-cream-800 border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:border-burgundy-200 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Impor dari Sheet / CSV
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip — compact 2 rows (3 + 2) */}
      <div className="grid grid-cols-6 bg-white border border-cream-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setStatusFilter('Semua')}
          className={`col-span-2 px-2.5 sm:px-3.5 py-2 border-r border-b border-cream-200 flex items-center justify-between gap-1.5 text-left transition-colors duration-150 ${
            statusFilter === 'Semua' ? 'bg-burgundy-50/80' : 'hover:bg-cream-50'
          }`}
        >
          <span className="text-[11px] text-cream-600 font-medium truncate">Total</span>
          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-burgundy-800 shrink-0">
            {counts.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Aman' ? 'Semua' : 'Aman')}
          className={`col-span-2 px-2.5 sm:px-3.5 py-2 border-r border-b border-cream-200 flex items-center justify-between gap-1.5 text-left transition-colors duration-150 ${
            statusFilter === 'Aman' ? 'bg-emerald-50/80' : 'hover:bg-cream-50'
          }`}
        >
          <span className="text-[11px] text-emerald-700 font-medium truncate">Aman</span>
          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-800 shrink-0">
            {counts.aman}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Kuning' ? 'Semua' : 'Kuning')}
          className={`col-span-2 px-2.5 sm:px-3.5 py-2 border-b border-cream-200 flex items-center justify-between gap-1.5 text-left transition-colors duration-150 ${
            statusFilter === 'Kuning' ? 'bg-amber-50/80' : 'hover:bg-cream-50'
          }`}
        >
          <span className="text-[11px] text-amber-700 font-medium truncate">Kuning</span>
          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-amber-800 shrink-0">
            {counts.kuning}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Merah' ? 'Semua' : 'Merah')}
          className={`col-span-3 px-2.5 sm:px-3.5 py-2 border-r border-cream-200 flex items-center justify-between gap-1.5 text-left transition-colors duration-150 ${
            statusFilter === 'Merah' ? 'bg-red-50/80' : 'hover:bg-cream-50'
          }`}
        >
          <span className="text-[11px] text-red-700 font-medium truncate">Merah (&lt;60)</span>
          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-red-800 shrink-0">
            {counts.merah}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'Hitam' ? 'Semua' : 'Hitam')}
          className={`col-span-3 px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-1.5 text-left transition-colors duration-150 ${
            statusFilter === 'Hitam' ? 'bg-slate-200/80' : 'hover:bg-cream-50'
          }`}
        >
          <span className="text-[11px] text-slate-900 font-medium truncate">Hitam (&lt;40)</span>
          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 shrink-0">
            {counts.hitam}
          </span>
        </button>
      </div>

      {/* Spreadsheet Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Org Segmented Control */}
          {isSingleOrg ? (
            <div className="inline-flex items-center px-3 py-1.5 bg-burgundy-50 text-burgundy-800 border border-burgundy-200 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0">
              Khusus {visibleOrgs[0]}
            </div>
          ) : (
            <div className="inline-flex items-center p-1 bg-cream-100 rounded-lg border border-cream-200/70">
              {(['Semua', 'OSIS', 'MPK'] as const).map((org) => (
                <button
                  key={org}
                  type="button"
                  onClick={() => setOrgFilter(org)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    orgFilter === org
                      ? 'bg-burgundy-700 text-white shadow-xs'
                      : 'text-cream-600 hover:text-burgundy-800'
                  }`}
                >
                  {org}
                </button>
              ))}
            </div>
          )}

          {/* Search */}
          <div className="relative flex-1 min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 text-cream-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, jabatan, kelas..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-cream-300 rounded-lg text-cream-900 placeholder:text-cream-400 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          {availablePeriodes.length > 1 && (
            <select
              value={periodeFilter}
              onChange={(e) => setPeriodeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono bg-white border border-cream-300 rounded-lg text-cream-900 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            >
              <option value="Semua">Semua Periode</option>
              {availablePeriodes.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto shrink-0 -ml-[7px] -mr-[10px] pb-0 pr-0 h-[34.1px]">
          {canEdit && missingRosterCount > 0 && (
            <button
              type="button"
              onClick={onLoadOfficialRoster}
              disabled={isLoadingRoster}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-burgundy-800 bg-burgundy-50 border border-burgundy-200 rounded-lg hover:bg-burgundy-100 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              {isLoadingRoster ? 'Memuat...' : `Muat +${missingRosterCount}`}
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={onImportMembers}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-800 hover:border-burgundy-200 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              Impor CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => exportMembersToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-800 hover:border-burgundy-200 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Ekspor CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-burgundy-800 bg-white border border-burgundy-700 rounded-lg hover:bg-burgundy-50 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              Tambah Anggota
            </button>
          )}
        </div>
      </div>

      {/* Filter Kelas & Rentang Sisa Poin — compact 2 rows */}
      <div className="bg-white border border-cream-200 rounded-xl p-2.5 space-y-2">
        {/* Row 1: Kelas & Preset Rentang Poin */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <label htmlFor="filter-kelas" className="text-[10px] font-semibold text-cream-600">
              Filter Kelas
            </label>
            <select
              id="filter-kelas"
              value={kelasFilter}
              onChange={(e) => setKelasFilter(e.target.value)}
              className="w-full px-2 py-1 text-xs font-medium bg-cream-50/60 border border-cream-300 rounded-lg text-cream-900 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            >
              <option value="Semua">Semua Kelas</option>
              {availableKelas.map((kelas) => (
                <option key={kelas} value={kelas}>
                  {kelas}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <label htmlFor="filter-rentang-preset" className="text-[10px] font-semibold text-cream-600">
              Rentang Poin
            </label>
            <select
              id="filter-rentang-preset"
              value={activePointPreset}
              onChange={(e) => handlePointPresetChange(e.target.value as PointRangePresetId)}
              className="w-full px-2 py-1 text-xs font-medium bg-cream-50/60 border border-cream-300 rounded-lg text-cream-900 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            >
              {POINT_RANGE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              {activePointPreset === 'kustom' && <option value="kustom">Kustom</option>}
            </select>
          </div>
        </div>

        {/* Row 2: Min – Maks Poin & Reset Filter */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-semibold text-cream-600 shrink-0">Poin</span>
            <input
              id="filter-poin-min"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={minPoinInput}
              onChange={(e) => setMinPoinInput(e.target.value)}
              placeholder="0"
              aria-label="Sisa poin minimum"
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-cream-50/60 border border-cream-300 rounded-lg text-cream-900 placeholder:text-cream-400 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
            <span className="text-xs text-cream-400 font-semibold" aria-hidden="true">
              –
            </span>
            <input
              id="filter-poin-max"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={maxPoinInput}
              onChange={(e) => setMaxPoinInput(e.target.value)}
              placeholder="100"
              aria-label="Sisa poin maksimum"
              className="w-16 px-2 py-1 text-xs font-mono tabular-nums bg-cream-50/60 border border-cream-300 rounded-lg text-cream-900 placeholder:text-cream-400 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
            {rangeInverted && (
              <p role="alert" className="text-[11px] font-medium text-red-700 truncate">
                Min &gt; Maks
              </p>
            )}
          </div>

          {filtersActive && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-burgundy-800 bg-burgundy-50 border border-burgundy-200 rounded-lg hover:bg-burgundy-100 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Spreadsheet Grid Table */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse text-left">
            <thead>
              <tr className="bg-cream-100/80 border-b border-cream-200 text-xs font-semibold text-cream-700">
                <th className="px-3 py-2.5 border-r border-cream-200 w-12 text-center font-mono">No</th>
                <th className="px-3.5 py-2.5 border-r border-cream-200 min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('nama')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap"
                  >
                    Nama Anggota
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 w-32 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('organisasi')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap"
                  >
                    Organisasi
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 min-w-[200px] whitespace-nowrap">Jabatan</th>
                <th className="px-3 py-2.5 border-r border-cream-200 w-28">
                  <button
                    type="button"
                    onClick={() => toggleSort('kelas')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap"
                  >
                    Kelas
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 text-right w-24 whitespace-nowrap">
                  Modal
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 text-right w-28 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalPotongan')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap ml-auto"
                  >
                    Potongan
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 text-right w-36 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('sisaPoin')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap ml-auto"
                  >
                    Sisa Poin
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 border-r border-cream-200 text-right w-20 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('jumlahPelanggaran')}
                    className="inline-flex items-center gap-1 hover:text-burgundy-800 whitespace-nowrap ml-auto"
                  >
                    Kasus
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className={`px-3 py-2.5 w-36 whitespace-nowrap ${canEdit ? 'border-r border-cream-200' : ''}`}>
                  Status Warning
                </th>
                {canEdit && <th className="px-3 py-2.5 text-right w-28 whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 11 : 10} className="px-6 py-10 text-center text-sm text-cream-500">
                    <div>Tidak ada anggota yang sesuai dengan filter atau pencarian saat ini.</div>
                    {filtersActive && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-burgundy-800 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:border-burgundy-200 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Filter
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((m, idx) => {
                  const tint = WARNING_META[m.statusWarning].rowTintClass;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => onSelectMember(m)}
                      className={`group cursor-pointer transition-colors hover:bg-burgundy-50/70 ${tint}`}
                    >
                      <td className="px-3 py-2 border-r border-cream-200/80 text-center font-mono tabular-nums text-xs text-cream-500">
                        {idx + 1}
                      </td>
                      <td className="px-3.5 py-2 border-r border-cream-200/80 font-semibold text-cream-900 whitespace-nowrap">
                        <div className="flex items-center justify-between gap-2">
                          <span>{m.nama}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-cream-300 group-hover:text-burgundy-700 transition-colors shrink-0" />
                        </div>
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80 text-xs font-semibold text-cream-700 whitespace-nowrap">
                        {m.organisasi}
                      </td>
                      <td
                        className="px-2.5 py-1.5 border-r border-cream-200/80 text-xs text-cream-700 whitespace-nowrap"
                        onClick={canEdit ? (e) => e.stopPropagation() : undefined}
                      >
                        {canEdit ? (
                          <select
                            aria-label={`Jabatan ${m.nama} (${m.organisasi})`}
                            value={m.jabatan}
                            disabled={savingJabatanId === m.id}
                            onChange={async (e) => {
                              const nextJabatan = e.target.value;
                              if (nextJabatan === m.jabatan) return;
                              setSavingJabatanId(m.id);
                              try {
                                await onUpdateMemberJabatan(m, nextJabatan);
                              } finally {
                                setSavingJabatanId((curr) => (curr === m.id ? null : curr));
                              }
                            }}
                            className="w-full min-w-[180px] max-w-[230px] px-2 py-1 text-xs font-medium text-cream-800 bg-white border border-cream-200 rounded-md hover:border-burgundy-300 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700 disabled:opacity-60"
                          >
                            {!getFlatJabatanOptionsForOrg(m.organisasi).includes(m.jabatan) && (
                              <option value={m.jabatan}>{m.jabatan}</option>
                            )}
                            {getJabatanGroupsForOrg(m.organisasi).map((group) => (
                              <optgroup key={group.label} label={group.label}>
                                {group.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        ) : (
                          <span>{m.jabatan}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80 text-xs font-mono tabular-nums text-cream-700 whitespace-nowrap">
                        {m.kelas}
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs text-cream-500">
                        {m.poinAwal}
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs font-semibold">
                        {m.totalPotongan > 0 ? (
                          <span className="text-red-700">−{m.totalPotongan}</span>
                        ) : (
                          <span className="text-cream-400">0</span>
                        )}
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 min-w-[52px]">
                            <PointBar sisaPoin={m.sisaPoin} status={m.statusWarning} />
                          </div>
                          <span className="font-mono tabular-nums text-sm font-bold text-cream-900 w-8 text-right">
                            {m.sisaPoin}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs text-cream-700">
                        {m.jumlahPelanggaran}
                      </td>
                      <td className={`px-3 py-2 ${canEdit ? 'border-r border-cream-200/80' : ''}`}>
                        <WarningStatusBadge status={m.statusWarning} />
                      </td>
                      {canEdit && (
                        <td
                          className="px-3 py-2 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onQuickViolation(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-burgundy-800 bg-white border border-cream-300 rounded-md hover:bg-burgundy-700 hover:text-white hover:border-burgundy-700 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            Catat
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-cream-50 border-t border-cream-200 text-xs text-cream-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            Menampilkan <strong className="font-mono tabular-nums text-cream-700">{filtered.length}</strong> dari{' '}
            <strong className="font-mono tabular-nums text-cream-700">{members.length}</strong> anggota
          </span>
          <span>
            {canEdit
              ? 'Klik baris anggota untuk melihat riwayat pelanggaran, edit, atau reset poin.'
              : 'Mode Lihat · Klik baris anggota untuk membaca riwayat pelanggaran lengkap.'}
          </span>
        </div>
      </div>
    </div>
  );
}
