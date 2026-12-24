import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { KATEGORI_LIST } from '../lib/constants';
import { exportViolationsToCsv } from '../lib/csv';
import { formatTanggalIndo } from '../lib/points';
import type { KategoriPelanggaran, Organisasi, Violation } from '../types';

interface ViolationHistoryViewProps {
  violations: Violation[];
  isLoading: boolean;
  canEdit: boolean;
  onAddViolation: () => void;
  onEditViolation: (violation: Violation) => void;
  onDeleteViolation: (violation: Violation) => void;
  hasMembers: boolean;
  visibleOrgs?: Organisasi[];
}

export function ViolationHistoryView({
  violations,
  isLoading,
  canEdit,
  onAddViolation,
  onEditViolation,
  onDeleteViolation,
  hasMembers,
  visibleOrgs = ['OSIS', 'MPK'],
}: ViolationHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState<'Semua' | Organisasi>('Semua');
  const [katFilter, setKatFilter] = useState<'Semua' | KategoriPelanggaran>('Semua');

  const isSingleOrg = visibleOrgs.length === 1;
  const effectiveOrgFilter: 'Semua' | Organisasi = isSingleOrg ? visibleOrgs[0] : orgFilter;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return violations.filter((v) => {
      if (effectiveOrgFilter !== 'Semua' && v.organisasi !== effectiveOrgFilter) return false;
      if (katFilter !== 'Semua' && v.kategori !== katFilter) return false;
      if (q) {
        const hay = `${v.memberNama} ${v.deskripsi} ${v.catatan ?? ''} ${v.kelas} ${v.dicatatOleh}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [violations, search, effectiveOrgFilter, katFilter]);

  const totalPoinDeducted = useMemo(
    () => filtered.reduce((acc, v) => acc + v.poinMinus, 0),
    [filtered],
  );

  if (isLoading) {
    return (
      <div className="bg-white border border-cream-200 rounded-xl p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-9 bg-cream-100 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
                    orgFilter === org ? 'bg-burgundy-700 text-white shadow-xs' : 'text-cream-600 hover:text-burgundy-800'
                  }`}
                >
                  {org}
                </button>
              ))}
            </div>
          )}

          <select
            value={katFilter}
            onChange={(e) => setKatFilter(e.target.value as 'Semua' | KategoriPelanggaran)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-cream-300 rounded-lg text-cream-900 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
          >
            <option value="Semua">Semua Kategori</option>
            {KATEGORI_LIST.map((cat) => (
              <option key={cat.kategori} value={cat.kategori}>
                {cat.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px] sm:w-64">
            <Search className="w-3.5 h-3.5 text-cream-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau pelanggaran..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-cream-300 rounded-lg text-cream-900 placeholder:text-cream-400 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportViolationsToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-800 hover:border-burgundy-200 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={onAddViolation}
              disabled={!hasMembers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Pelanggaran
            </button>
          )}
        </div>
      </div>

      {violations.length === 0 ? (
        <div className="bg-white border border-cream-200 rounded-xl p-10 text-center">
          <h2 className="text-base font-semibold text-cream-900">Belum Ada Riwayat Pelanggaran</h2>
          <p className="text-sm text-cream-600 mt-1.5">
            Semua pelanggaran yang dicatat akan tampil di log ini secara urut dari terbaru.
          </p>
          {canEdit && hasMembers && (
            <button
              type="button"
              onClick={onAddViolation}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800"
            >
              <Plus className="w-4 h-4" />
              Catat Pelanggaran Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse text-left">
              <thead>
                <tr className="bg-cream-100/80 border-b border-cream-200 text-xs font-semibold text-cream-700">
                  <th className="px-3 py-2.5 border-r border-cream-200 w-12 text-center font-mono">No</th>
                  <th className="px-3 py-2.5 border-r border-cream-200 w-32 whitespace-nowrap">Tanggal</th>
                  <th className="px-3.5 py-2.5 border-r border-cream-200 min-w-[170px] whitespace-nowrap">Anggota</th>
                  <th className="px-3 py-2.5 border-r border-cream-200 w-20">Org</th>
                  <th className="px-3 py-2.5 border-r border-cream-200 w-32 whitespace-nowrap">Kategori</th>
                  <th className="px-3 py-2.5 border-r border-cream-200 text-right w-20">Poin</th>
                  <th className="px-3.5 py-2.5 border-r border-cream-200 min-w-[260px]">Deskripsi Pelanggaran</th>
                  <th className={`px-3 py-2.5 w-32 whitespace-nowrap ${canEdit ? 'border-r border-cream-200' : ''}`}>Dicatat Oleh</th>
                  {canEdit && <th className="px-3 py-2.5 text-right w-24">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="px-6 py-10 text-center text-sm text-cream-500">
                      Tidak ada catatan pelanggaran sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((v, idx) => {
                    const catMeta = KATEGORI_LIST.find((c) => c.kategori === v.kategori);
                    return (
                      <tr key={v.id} className="hover:bg-burgundy-50/50 transition-colors">
                        <td className="px-3 py-2.5 border-r border-cream-200/80 text-center font-mono tabular-nums text-xs text-cream-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 border-r border-cream-200/80 font-mono tabular-nums text-xs text-cream-700 whitespace-nowrap">
                          {formatTanggalIndo(v.tanggal)}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-cream-200/80 whitespace-nowrap">
                          <div className="font-semibold text-cream-900 text-xs">{v.memberNama}</div>
                          <div className="text-[11px] font-mono tabular-nums text-cream-500">{v.kelas}</div>
                        </td>
                        <td className="px-3 py-2.5 border-r border-cream-200/80 text-xs font-semibold text-cream-700">
                          {v.organisasi}
                        </td>
                        <td className="px-3 py-2.5 border-r border-cream-200/80 text-xs whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border font-semibold ${
                              catMeta
                                ? `${catMeta.bgClass} ${catMeta.textClass} ${catMeta.borderClass}`
                                : 'bg-cream-50 text-cream-700 border-cream-200'
                            }`}
                          >
                            {v.kategori}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 border-r border-cream-200/80 text-right font-mono tabular-nums text-xs font-bold text-red-700">
                          −{v.poinMinus}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-cream-200/80 text-xs text-cream-800">
                          <div>{v.deskripsi}</div>
                          {v.catatan && (
                            <div className="text-[11px] text-cream-500 mt-0.5">Catatan: {v.catatan}</div>
                          )}
                        </td>
                        <td className={`px-3 py-2.5 text-xs text-cream-600 whitespace-nowrap truncate max-w-[140px] ${canEdit ? 'border-r border-cream-200/80' : ''}`}>
                          {v.dicatatOleh}
                        </td>
                        {canEdit && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditViolation(v)}
                                className="p-1.5 text-cream-500 hover:text-burgundy-800 hover:bg-burgundy-50 rounded"
                                title="Edit keterangan"
                                aria-label="Edit keterangan"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteViolation(v)}
                                className="p-1.5 text-cream-500 hover:text-red-700 hover:bg-red-50 rounded"
                                title="Hapus & pulihkan poin"
                                aria-label="Hapus dan pulihkan poin"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-cream-50 border-t border-cream-200 text-xs text-cream-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Total <strong className="font-mono tabular-nums text-cream-900">{filtered.length}</strong> catatan pelanggaran
            </span>
            <span>
              Akumulasi potongan: <strong className="font-mono tabular-nums text-red-700">−{totalPoinDeducted} poin</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
