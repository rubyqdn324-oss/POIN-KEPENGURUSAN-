import { useMemo, useState } from 'react';
import { BarChart3, Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KATEGORI_LIST } from '../lib/constants';
import type { KategoriPelanggaran, Member, Organisasi, Violation } from '../types';

interface StatisticsViewProps {
  members: Member[];
  violations: Violation[];
  isLoading: boolean;
  canEdit: boolean;
  hasMembers: boolean;
  onAddViolation: () => void;
  visibleOrgs?: Organisasi[];
}

interface CategoryDatum {
  kategori: KategoriPelanggaran;
  poinMinus: number;
  jumlahKasus: number;
  totalPotongan: number;
  persentase: number;
  color: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
}

const CATEGORY_BAR_COLORS: Record<KategoriPelanggaran, string> = {
  Ringan: '#D97706', // kuning
  Sedang: '#EA580C', // oren
  Berat: '#DC2626', // merah
  'Sangat Berat': '#991B1B', // merah tua
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CategoryDatum }>;
}

function ChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-cream-200 rounded-lg px-3.5 py-2.5 shadow-md text-xs space-y-1">
      <div className="flex items-center gap-2 font-semibold text-cream-900">
        <span
          className="w-2.5 h-2.5 rounded-xs shrink-0"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        <span>{item.kategori}</span>
      </div>
      <div className="flex items-center justify-between gap-5 text-cream-600">
        <span>Jumlah Kasus</span>
        <span className="font-mono tabular-nums font-bold text-cream-900">
          {item.jumlahKasus} kasus
        </span>
      </div>
      <div className="flex items-center justify-between gap-5 text-cream-600">
        <span>Total Potongan</span>
        <span className="font-mono tabular-nums font-semibold text-red-700">
          {item.totalPotongan > 0 ? `−${item.totalPotongan} poin` : '0 poin'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-5 text-cream-600">
        <span>Proporsi</span>
        <span className="font-mono tabular-nums font-semibold text-burgundy-800">
          {item.persentase.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

export function StatisticsView({
  members,
  violations,
  isLoading,
  canEdit,
  hasMembers,
  onAddViolation,
  visibleOrgs = ['OSIS', 'MPK'],
}: StatisticsViewProps) {
  const [orgFilter, setOrgFilter] = useState<'Semua' | Organisasi>('Semua');
  const [periodeFilter, setPeriodeFilter] = useState<string>('Semua');

  const isSingleOrg = visibleOrgs.length === 1;
  const effectiveOrgFilter: 'Semua' | Organisasi = isSingleOrg ? visibleOrgs[0] : orgFilter;

  const availablePeriodes = useMemo(() => {
    const set = new Set<string>();
    for (const m of members) if (m.periode) set.add(m.periode);
    for (const v of violations) if (v.periode) set.add(v.periode);
    return Array.from(set).sort().reverse();
  }, [members, violations]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (effectiveOrgFilter !== 'Semua' && m.organisasi !== effectiveOrgFilter) return false;
      if (periodeFilter !== 'Semua' && m.periode !== periodeFilter) return false;
      return true;
    });
  }, [members, effectiveOrgFilter, periodeFilter]);

  const filteredViolations = useMemo(() => {
    return violations.filter((v) => {
      if (effectiveOrgFilter !== 'Semua' && v.organisasi !== effectiveOrgFilter) return false;
      if (periodeFilter !== 'Semua' && v.periode !== periodeFilter) return false;
      return true;
    });
  }, [violations, effectiveOrgFilter, periodeFilter]);

  const stats = useMemo(() => {
    const totalKasus = filteredViolations.length;
    let totalPotongan = 0;
    const affectedMemberIds = new Set<string>();

    const countMap = new Map<KategoriPelanggaran, { count: number; minus: number }>();
    for (const cat of KATEGORI_LIST) {
      countMap.set(cat.kategori, { count: 0, minus: 0 });
    }

    for (const v of filteredViolations) {
      totalPotongan += v.poinMinus;
      affectedMemberIds.add(v.memberId);
      const entry = countMap.get(v.kategori);
      if (entry) {
        entry.count += 1;
        entry.minus += v.poinMinus;
      }
    }

    const chartData: CategoryDatum[] = KATEGORI_LIST.map((cat) => {
      const entry = countMap.get(cat.kategori) ?? { count: 0, minus: 0 };
      const persentase = totalKasus > 0 ? (entry.count / totalKasus) * 100 : 0;
      return {
        kategori: cat.kategori,
        poinMinus: cat.poinMinus,
        jumlahKasus: entry.count,
        totalPotongan: entry.minus,
        persentase,
        color: CATEGORY_BAR_COLORS[cat.kategori],
        textClass: cat.textClass,
        bgClass: cat.bgClass,
        borderClass: cat.borderClass,
      };
    });

    let topCategory: CategoryDatum | null = null;
    for (const item of chartData) {
      if (item.jumlahKasus > 0 && (!topCategory || item.jumlahKasus > topCategory.jumlahKasus)) {
        topCategory = item;
      }
    }

    const amanCount = filteredMembers.filter((m) => m.statusWarning === 'Aman').length;

    return {
      totalKasus,
      totalPotongan,
      affectedCount: affectedMemberIds.size,
      totalMembers: filteredMembers.length,
      amanCount,
      chartData,
      topCategory,
    };
  }, [filteredMembers, filteredViolations]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-9 w-56 bg-cream-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-cream-200 rounded-xl divide-x divide-cream-200 h-24 animate-pulse" />
        <div className="bg-white border border-cream-200 rounded-xl p-6 h-80 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isSingleOrg ? (
            <div className="inline-flex items-center px-3 py-1.5 bg-burgundy-50 text-burgundy-800 border border-burgundy-200 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0">
              Khusus {visibleOrgs[0]}
            </div>
          ) : (
            <div
              className="inline-flex items-center p-1 bg-cream-100 rounded-lg border border-cream-200/70"
              role="group"
              aria-label="Filter organisasi"
            >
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

          {availablePeriodes.length > 1 && (
            <select
              aria-label="Filter periode"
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

        <div className="text-xs text-cream-500">
          Menampilkan data{' '}
          <span className="font-semibold text-burgundy-800">
            {effectiveOrgFilter === 'Semua' ? 'OSIS & MPK' : effectiveOrgFilter}
          </span>
          {periodeFilter !== 'Semua' ? ` · Periode ${periodeFilter}` : ''}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-cream-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-cream-200 overflow-hidden">
        <div className="px-5 py-4 border-r border-cream-200 lg:border-r-0">
          <div className="text-xs font-medium text-cream-500">Total Kasus</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-burgundy-800 mt-1">
            {stats.totalKasus}
          </div>
          <div className="text-[11px] text-cream-500 mt-0.5">pelanggaran tercatat</div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-cream-500">Total Potongan Poin</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {stats.totalPotongan > 0 ? `−${stats.totalPotongan}` : '0'}
          </div>
          <div className="text-[11px] text-cream-500 mt-0.5">poin dikurangi</div>
        </div>

        <div className="px-5 py-4 border-r border-cream-200 lg:border-r-0">
          <div className="text-xs font-medium text-cream-500">Anggota Tercatat Kasus</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cream-900 mt-1">
            {stats.affectedCount}
            <span className="text-sm font-normal text-cream-400"> / {stats.totalMembers}</span>
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5 font-mono tabular-nums">
            {stats.amanCount} anggota status Aman
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-xs font-medium text-cream-500">Kategori Terbanyak</div>
          {stats.topCategory ? (
            <>
              <div className={`text-lg font-bold mt-1.5 ${stats.topCategory.textClass}`}>
                {stats.topCategory.kategori}
              </div>
              <div className="text-[11px] text-cream-500 mt-0.5 font-mono tabular-nums">
                {stats.topCategory.jumlahKasus} kasus ({stats.topCategory.persentase.toFixed(1)}%)
              </div>
            </>
          ) : (
            <>
              <div className="text-2xl font-bold font-mono text-cream-400 mt-1">—</div>
              <div className="text-[11px] text-cream-500 mt-0.5">belum ada kasus</div>
            </>
          )}
        </div>
      </div>

      {/* Main Bar Chart Card */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-200 bg-burgundy-50/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-burgundy-700 text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-cream-900">
                Jumlah Kasus per Kategori Pelanggaran
              </h2>
              <p className="text-xs text-cream-500 mt-0.5">
                Arahkan kursor atau ketuk batang untuk melihat rincian kasus dan total potongan poin.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          {stats.totalKasus === 0 ? (
            <div className="py-14 px-4 text-center border border-dashed border-cream-300 rounded-xl bg-cream-50/70">
              <p className="text-sm font-semibold text-cream-800">
                Belum ada pelanggaran tercatat untuk{' '}
                {effectiveOrgFilter === 'Semua' ? 'OSIS maupun MPK' : effectiveOrgFilter}
              </p>
              <p className="text-xs text-cream-500 mt-1.5 max-w-md mx-auto">
                Grafik batang akan langsung terisi otomatis setiap kali admin mencatat pelanggaran baru.
              </p>
              {canEdit && hasMembers && (
                <button
                  type="button"
                  onClick={onAddViolation}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Catat Pelanggaran
                </button>
              )}
            </div>
          ) : (
            <div className="w-full h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.chartData}
                  margin={{ top: 16, right: 20, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7DCDA" />
                  <XAxis
                    dataKey="kategori"
                    axisLine={{ stroke: '#D5C5C2' }}
                    tickLine={false}
                    tick={{ fill: '#49383B', fontSize: 12, fontWeight: 600 }}
                    dy={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    tick={{ fill: '#7C6668', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(107, 18, 40, 0.05)' }}
                    content={<ChartTooltip />}
                  />
                  <Bar
                    dataKey="jumlahKasus"
                    name="Jumlah Kasus"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={76}
                  >
                    {stats.chartData.map((entry) => (
                      <Cell key={entry.kategori} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Category Breakdown Table (no example violations) */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-cream-200 bg-burgundy-50/40">
          <h3 className="text-sm font-semibold text-cream-900">Rincian Rekap per Kategori</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse text-left">
            <thead>
              <tr className="bg-cream-100/80 border-b border-cream-200 text-xs font-semibold text-cream-700">
                <th className="px-5 py-2.5 border-r border-cream-200">Kategori</th>
                <th className="px-4 py-2.5 border-r border-cream-200 text-right whitespace-nowrap">
                  Bobot Poin
                </th>
                <th className="px-4 py-2.5 border-r border-cream-200 text-right whitespace-nowrap">
                  Jumlah Kasus
                </th>
                <th className="px-4 py-2.5 border-r border-cream-200 text-right whitespace-nowrap">
                  Total Potongan
                </th>
                <th className="px-5 py-2.5 text-right whitespace-nowrap">Persentase</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {stats.chartData.map((row) => (
                <tr key={row.kategori} className="hover:bg-burgundy-50/40 transition-colors">
                  <td className="px-5 py-3 border-r border-cream-200/80">
                    <span
                      className={`inline-flex items-center gap-2 px-2.5 py-0.5 rounded border text-xs font-semibold ${row.bgClass} ${row.textClass} ${row.borderClass}`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      {row.kategori}
                    </span>
                  </td>
                  <td className={`px-4 py-3 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs font-semibold ${row.textClass}`}>
                    −{row.poinMinus}
                  </td>
                  <td className="px-4 py-3 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs font-bold text-cream-900">
                    {row.jumlahKasus}
                  </td>
                  <td className="px-4 py-3 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs font-semibold">
                    {row.totalPotongan > 0 ? (
                      <span className="text-red-700">−{row.totalPotongan}</span>
                    ) : (
                      <span className="text-cream-400">0</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-xs font-semibold text-burgundy-800">
                    {row.persentase.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
