import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { KATEGORI_LIST, LIMITS, WARNING_META } from '../lib/constants';
import { calculateSisaPoin, getPoinMinus, getTodayIso, getWarningStatus } from '../lib/points';
import { WarningStatusBadge } from './StatusIndicator';
import type { KategoriPelanggaran, Member, ViolationFormInput } from '../types';

interface RecordViolationModalProps {
  open: boolean;
  members: Member[];
  initialMemberId?: string;
  initialKategori?: KategoriPelanggaran;
  initialDeskripsi?: string;
  onClose: () => void;
  onSubmit: (member: Member, input: ViolationFormInput) => Promise<void>;
}

export function RecordViolationModal({
  open,
  members,
  initialMemberId,
  initialKategori = 'Berat',
  initialDeskripsi = '',
  onClose,
  onSubmit,
}: RecordViolationModalProps) {
  const [memberId, setMemberId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [tanggal, setTanggal] = useState(getTodayIso());
  const [kategori, setKategori] = useState<KategoriPelanggaran>(initialKategori);
  const [deskripsi, setDeskripsi] = useState(initialDeskripsi);
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMemberId(initialMemberId ?? members[0]?.id ?? '');
    setMemberSearch('');
    setTanggal(getTodayIso());
    setKategori(initialKategori);
    setDeskripsi(initialDeskripsi);
    setCatatan('');
    setError(null);
  }, [open, initialMemberId, initialKategori, initialDeskripsi, members]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.nama.toLowerCase().includes(q) ||
        m.organisasi.toLowerCase().includes(q) ||
        m.kelas.toLowerCase().includes(q),
    );
  }, [members, memberSearch]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === memberId) ?? null,
    [members, memberId],
  );

  const preview = useMemo(() => {
    const minus = getPoinMinus(kategori);
    if (!selectedMember) return { minus, newPotongan: minus, newSisa: 100 - minus, newStatus: 'Aman' as const, changed: false };
    const newPotongan = selectedMember.totalPotongan + minus;
    const newSisa = calculateSisaPoin(newPotongan, selectedMember.poinAwal);
    const newStatus = getWarningStatus(newSisa);
    return {
      minus,
      newPotongan,
      newSisa,
      newStatus,
      changed: newStatus !== selectedMember.statusWarning,
    };
  }, [selectedMember, kategori]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedMember) {
      setError('Pilih anggota terlebih dahulu.');
      return;
    }
    const cleanDesk = deskripsi.trim();
    if (cleanDesk.length < LIMITS.DESKRIPSI_MIN) {
      setError('Deskripsi pelanggaran minimal 3 karakter.');
      return;
    }
    if (!tanggal) {
      setError('Tanggal kejadian wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit(selectedMember, {
        memberId: selectedMember.id,
        tanggal,
        kategori,
        deskripsi: cleanDesk,
        catatan: catatan.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggaran.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-violation-title"
    >
      <div className="w-full max-w-xl bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
          <div>
            <h2 id="record-violation-title" className="text-base font-semibold text-cream-900">
              Catat Pelanggaran Anggota
            </h2>
            <p className="text-xs text-cream-500 mt-0.5">
              Poin anggota otomatis berkurang sesuai kategori pelanggaran yang dipilih.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-cream-500 hover:text-burgundy-900 hover:bg-burgundy-50 rounded-lg transition-colors"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          {/* Member Picker */}
          <div className="space-y-1.5">
            <label htmlFor="violation-member" className="block text-xs font-semibold text-cream-700">
              Pilih Anggota (OSIS / MPK)
            </label>
            {members.length > 6 && (
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Cari nama, kelas, atau OSIS/MPK..."
                className="w-full px-3 py-1.5 text-xs border border-cream-200 bg-cream-50 rounded-lg focus:outline-none focus:bg-white focus:border-burgundy-700"
              />
            )}
            <select
              id="violation-member"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            >
              {filteredMembers.length === 0 && <option value="">Tidak ada anggota cocok</option>}
              {filteredMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama} — {m.organisasi} · {m.kelas} (Sisa {m.sisaPoin} poin)
                </option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div>
            <label htmlFor="violation-date" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Tanggal Kejadian
            </label>
            <input
              id="violation-date"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full sm:w-48 px-3 py-2 text-sm font-mono tabular-nums border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          {/* Category Selector */}
          <div>
            <span className="block text-xs font-semibold text-cream-700 mb-1.5">
              Kategori Pelanggaran
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {KATEGORI_LIST.map((cat) => {
                const active = kategori === cat.kategori;
                return (
                  <button
                    key={cat.kategori}
                    type="button"
                    onClick={() => setKategori(cat.kategori)}
                    className={`px-3 py-2.5 text-left rounded-lg border transition-colors ${cat.bgClass} ${cat.textClass} ${cat.borderClass} ${
                      active
                        ? 'ring-2 ring-burgundy-700 ring-offset-1 shadow-xs'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="text-xs font-semibold whitespace-nowrap">{cat.kategori}</div>
                    <div className={`text-xs font-mono tabular-nums mt-0.5 font-semibold ${cat.textClass}`}>
                      −{cat.poinMinus} poin
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="violation-desc" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Deskripsi Pelanggaran
            </label>
            <textarea
              id="violation-desc"
              rows={2}
              required
              maxLength={LIMITS.DESKRIPSI_MAX}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Tuliskan deskripsi pelanggaran"
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          {/* Optional Note */}
          <div>
            <label htmlFor="violation-note" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="violation-note"
              type="text"
              maxLength={LIMITS.CATATAN_MAX}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Misal: Sudah dikonfirmasi sekretaris rapat"
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          {/* Live Point Preview */}
          {selectedMember && (
            <div className="p-3.5 rounded-lg bg-cream-50 border border-cream-200">
              <div className="text-xs font-medium text-cream-600 mb-2">
                Simulasi Perubahan Poin · {selectedMember.nama}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 font-mono tabular-nums text-sm">
                  <span className="font-semibold text-cream-700">{selectedMember.sisaPoin}</span>
                  <span className="text-red-700 font-semibold">− {preview.minus}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-cream-500" aria-hidden="true" />
                  <span className="text-base font-bold text-cream-900">{preview.newSisa} poin</span>
                </div>
                <WarningStatusBadge status={preview.newStatus} />
              </div>
              {preview.changed && (
                <p className="text-xs font-medium text-cream-700 mt-2">
                  Status berubah dari <strong>{WARNING_META[selectedMember.statusWarning].label}</strong> menjadi{' '}
                  <strong>{WARNING_META[preview.newStatus].label}</strong>.
                </p>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-cream-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving || !selectedMember}
              className="px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors disabled:opacity-50"
            >
              {isSaving ? 'Menyimpan...' : `Simpan (−${preview.minus} poin)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
