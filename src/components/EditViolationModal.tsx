import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { LIMITS } from '../lib/constants';
import type { Violation } from '../types';

interface EditViolationModalProps {
  violation: Violation | null;
  onClose: () => void;
  onSubmit: (violationId: string, data: { tanggal: string; deskripsi: string; catatan: string }) => Promise<void>;
}

export function EditViolationModal({ violation, onClose, onSubmit }: EditViolationModalProps) {
  const [tanggal, setTanggal] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!violation) return;
    setTanggal(violation.tanggal);
    setDeskripsi(violation.deskripsi);
    setCatatan(violation.catatan ?? '');
    setError(null);
  }, [violation]);

  if (!violation) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanDesk = deskripsi.trim();
    if (cleanDesk.length < LIMITS.DESKRIPSI_MIN) {
      setError('Deskripsi pelanggaran minimal 3 karakter.');
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit(violation.id, {
        tanggal,
        deskripsi: cleanDesk,
        catatan: catatan.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui catatan.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-violation-title"
    >
      <div className="w-full max-w-md bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
          <div>
            <h2 id="edit-violation-title" className="text-base font-semibold text-cream-900">
              Edit Keterangan Pelanggaran
            </h2>
            <p className="text-xs text-cream-500 mt-0.5">
              {violation.memberNama} · {violation.kategori} (−{violation.poinMinus} poin)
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="edit-v-date" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Tanggal
            </label>
            <input
              id="edit-v-date"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-48 px-3 py-2 text-sm font-mono tabular-nums border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          <div>
            <label htmlFor="edit-v-desc" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Deskripsi Pelanggaran
            </label>
            <textarea
              id="edit-v-desc"
              rows={3}
              required
              maxLength={LIMITS.DESKRIPSI_MAX}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          <div>
            <label htmlFor="edit-v-note" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Catatan Tambahan
            </label>
            <input
              id="edit-v-note"
              type="text"
              maxLength={LIMITS.CATATAN_MAX}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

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
              disabled={isSaving}
              className="px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
