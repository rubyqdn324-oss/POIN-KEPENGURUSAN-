import { useMemo } from 'react';
import { Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { KATEGORI_LIST, WARNING_META } from '../lib/constants';
import { formatTanggalIndo } from '../lib/points';
import { PointBar, WarningStatusBadge } from './StatusIndicator';
import type { KategoriPelanggaran, Member, Violation } from '../types';

interface MemberDetailDrawerProps {
  member: Member | null;
  violations: Violation[];
  canEdit: boolean;
  onClose: () => void;
  onAddViolation: (member: Member) => void;
  onEditMember: (member: Member) => void;
  onResetMember: (member: Member) => void;
  onDeleteMember: (member: Member) => void;
  onEditViolation: (violation: Violation) => void;
  onDeleteViolation: (violation: Violation) => void;
}

export function MemberDetailDrawer({
  member,
  violations,
  canEdit,
  onClose,
  onAddViolation,
  onEditMember,
  onResetMember,
  onDeleteMember,
  onEditViolation,
  onDeleteViolation,
}: MemberDetailDrawerProps) {
  const memberViolations = useMemo(() => {
    if (!member) return [];
    return violations.filter((v) => v.memberId === member.id);
  }, [member, violations]);

  const countByKategori = useMemo(() => {
    const counts: Record<KategoriPelanggaran, number> = {
      Ringan: 0,
      Sedang: 0,
      Berat: 0,
      'Sangat Berat': 0,
    };
    for (const v of memberViolations) {
      counts[v.kategori] = (counts[v.kategori] ?? 0) + 1;
    }
    return counts;
  }, [memberViolations]);

  if (!member) return null;

  const warningMeta = WARNING_META[member.statusWarning];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-burgundy-950/45" role="dialog" aria-modal="true">
      <button
        type="button"
        onClick={onClose}
        className="flex-1 cursor-default"
        aria-label="Tutup panel"
      />
      <aside className="relative w-full max-w-lg bg-white border-l border-cream-200 h-full flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-cream-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-cream-500 flex items-center gap-1.5">
              <span className="font-semibold text-burgundy-800">{member.organisasi}</span>
              <span aria-hidden="true">·</span>
              <span>{member.kelas}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{member.periode}</span>
            </div>
            <h2 className="text-lg font-bold text-cream-900 mt-0.5 truncate">{member.nama}</h2>
            <p className="text-xs text-cream-600">{member.jabatan}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-cream-500 hover:text-burgundy-900 hover:bg-burgundy-50 rounded-lg shrink-0 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Points Summary */}
          <div className="p-4 rounded-xl border border-cream-200 bg-cream-50">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-cream-600">Sisa Poin Kepengurusan</div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold font-mono tabular-nums text-cream-900">
                    {member.sisaPoin}
                  </span>
                  <span className="text-sm font-mono tabular-nums text-cream-500">
                    / {member.poinAwal}
                  </span>
                </div>
              </div>
              <WarningStatusBadge status={member.statusWarning} />
            </div>

            <div className="mt-4">
              <PointBar sisaPoin={member.sisaPoin} status={member.statusWarning} showThresholds />
            </div>

            <p className="text-xs text-cream-600 mt-3 leading-relaxed">
              {warningMeta.description}
            </p>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-cream-200 text-xs">
              <div>
                <span className="text-cream-500">Total Pengurangan</span>
                <div className="font-mono tabular-nums font-semibold text-red-700 mt-0.5">
                  {member.totalPotongan > 0 ? `−${member.totalPotongan} poin` : '0 poin'}
                </div>
              </div>
              <div>
                <span className="text-cream-500">Total Kasus</span>
                <div className="font-mono tabular-nums font-semibold text-cream-900 mt-0.5">
                  {member.jumlahPelanggaran} pelanggaran
                </div>
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div>
            <h3 className="text-xs font-semibold text-cream-700 mb-2.5">
              Rincian per Kategori Pelanggaran
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {KATEGORI_LIST.map((cat) => (
                <div
                  key={cat.kategori}
                  className={`px-3 py-2.5 border ${cat.borderClass} ${cat.bgClass} rounded-lg flex items-center justify-between`}
                >
                  <div>
                    <div className={`text-xs font-semibold ${cat.textClass}`}>{cat.kategori}</div>
                    <div className={`text-[11px] font-mono tabular-nums ${cat.textClass} opacity-85`}>
                      −{cat.poinMinus} / kasus
                    </div>
                  </div>
                  <span className={`text-sm font-bold font-mono tabular-nums ${cat.textClass}`}>
                    {countByKategori[cat.kategori]}x
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Violations List */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-cream-700">
                Riwayat Pelanggaran ({memberViolations.length})
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onAddViolation(member)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Catat Pelanggaran
                </button>
              )}
            </div>

            {memberViolations.length === 0 ? (
              <div className="py-8 px-4 text-center border border-dashed border-cream-300 rounded-lg bg-cream-50">
                <p className="text-sm font-medium text-cream-700">Belum ada pelanggaran tercatat</p>
                <p className="text-xs text-cream-500 mt-1">
                  Poin masih utuh 100 dari modal awal kepengurusan.
                </p>
              </div>
            ) : (
              <div className="border border-cream-200 rounded-lg divide-y divide-cream-200 overflow-hidden">
                {memberViolations.map((v) => {
                  const catMeta = KATEGORI_LIST.find((c) => c.kategori === v.kategori);
                  return (
                    <div key={v.id} className="p-3.5 bg-white hover:bg-burgundy-50/50 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-cream-500">
                            <span className="font-mono tabular-nums">
                              {formatTanggalIndo(v.tanggal)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${catMeta?.textClass ?? 'text-cream-700'}`}>
                              {v.kategori}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-cream-900 mt-1 leading-snug">
                            {v.deskripsi}
                          </p>
                          {v.catatan && (
                            <p className="text-xs text-cream-500 mt-1">Catatan: {v.catatan}</p>
                          )}
                          <p className="text-[11px] text-cream-500/80 mt-1.5">
                            Dicatat oleh {v.dicatatOleh}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-sm font-bold text-red-700">
                            −{v.poinMinus}
                          </span>
                          {canEdit && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditViolation(v)}
                                className="p-1 text-cream-500 hover:text-burgundy-800 hover:bg-burgundy-50 rounded transition-colors"
                                title="Edit keterangan"
                                aria-label="Edit keterangan"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteViolation(v)}
                                className="p-1 text-cream-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                title="Hapus & pulihkan poin"
                                aria-label="Hapus dan pulihkan poin"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        {canEdit ? (
          <div className="px-6 py-3.5 bg-cream-50 border-t border-cream-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEditMember(member)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onResetMember(member)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 transition-colors"
                title="Reset poin kembali ke 100"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset 100
              </button>
            </div>
            <button
              type="button"
              onClick={() => onDeleteMember(member)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          </div>
        ) : (
          <div className="px-6 py-3 bg-cream-50 border-t border-cream-200 text-xs text-cream-500">
            Mode Lihat · Hanya admin yang dapat mengubah data anggota atau mencatat pelanggaran.
          </div>
        )}
      </aside>
    </div>
  );
}
