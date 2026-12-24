import { Plus } from 'lucide-react';
import { KATEGORI_LIST, POIN_AWAL_DEFAULT, WARNING_META, WARNING_ORDER } from '../lib/constants';
import { WarningStatusBadge } from './StatusIndicator';
import type { KategoriPelanggaran } from '../types';

interface RulesViewProps {
  canEdit: boolean;
  onUsePreset: (kategori: KategoriPelanggaran, deskripsi: string) => void;
  hasMembers: boolean;
}

export function RulesView({ canEdit, onUsePreset, hasMembers }: RulesViewProps) {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-cream-200 rounded-xl p-6">
        <h2 className="text-lg font-bold text-cream-900">
          Ketentuan Poin & Status Peringatan OSIS / MPK
        </h2>
        <p className="text-sm text-cream-600 mt-1.5 max-w-2xl leading-relaxed">
          Setiap anggota OSIS dan MPK diberikan modal awal sebesar{' '}
          <strong className="font-mono tabular-nums text-burgundy-800">{POIN_AWAL_DEFAULT} poin</strong> untuk
          1 tahun masa kepengurusan. Setiap pelanggaran yang dicatat akan mengurangi sisa poin secara otomatis.
        </p>

        {/* Thresholds Table */}
        <div className="mt-6 border border-cream-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm border-collapse text-left">
            <thead>
              <tr className="bg-cream-100/80 border-b border-cream-200 text-xs font-semibold text-cream-700">
                <th className="px-4 py-2.5 border-r border-cream-200 w-44">Status Warning</th>
                <th className="px-4 py-2.5 border-r border-cream-200 w-48">Rentang Sisa Poin</th>
                <th className="px-4 py-2.5">Tindak Lanjut yang Disarankan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {WARNING_ORDER.map((status) => {
                const meta = WARNING_META[status];
                return (
                  <tr key={status}>
                    <td className="px-4 py-3 border-r border-cream-200">
                      <WarningStatusBadge status={status} />
                    </td>
                    <td className="px-4 py-3 border-r border-cream-200 font-mono tabular-nums text-xs font-semibold text-cream-900">
                      {meta.range}
                    </td>
                    <td className="px-4 py-3 text-xs text-cream-600">{meta.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Table (no example violations listed) */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-200 bg-burgundy-50/40">
          <h3 className="text-base font-semibold text-cream-900">Bobot Kategori Pelanggaran</h3>
          <p className="text-xs text-cream-500 mt-0.5">
            Potongan poin dihitung tetap untuk setiap kejadian yang tercatat.
          </p>
        </div>
        <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KATEGORI_LIST.map((cat) => (
            <div
              key={cat.kategori}
              className={`p-4 rounded-xl border ${cat.borderClass} ${cat.bgClass} flex flex-col justify-between gap-3`}
            >
              <div>
                <div className={`text-sm font-bold ${cat.textClass}`}>{cat.kategori}</div>
                <div className={`text-2xl font-mono tabular-nums font-bold mt-1.5 ${cat.textClass}`}>
                  −{cat.poinMinus} poin
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={!hasMembers}
                  onClick={() => onUsePreset(cat.kategori, '')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-burgundy-800 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-700 hover:text-white hover:border-burgundy-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Catat {cat.kategori}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
