import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_PERIODE,
  LIMITS,
  PATTERNS,
  getFlatJabatanOptionsForOrg,
  getJabatanGroupsForOrg,
} from '../lib/constants';
import type { Member, MemberFormInput, Organisasi } from '../types';

interface MemberFormModalProps {
  open: boolean;
  editingMember: Member | null;
  defaultPeriode?: string;
  onClose: () => void;
  onSubmit: (data: MemberFormInput) => Promise<void>;
}

export function MemberFormModal({
  open,
  editingMember,
  defaultPeriode = DEFAULT_PERIODE,
  onClose,
  onSubmit,
}: MemberFormModalProps) {
  const [nama, setNama] = useState('');
  const [organisasi, setOrganisasi] = useState<Organisasi>('OSIS');
  const [jabatan, setJabatan] = useState('');
  const [kelas, setKelas] = useState('');
  const [periode, setPeriode] = useState(defaultPeriode);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingMember) {
      setNama(editingMember.nama);
      setOrganisasi(editingMember.organisasi);
      setJabatan(editingMember.jabatan);
      setKelas(editingMember.kelas);
      setPeriode(editingMember.periode);
    } else {
      setNama('');
      setOrganisasi('OSIS');
      setJabatan('Anggota');
      setKelas('');
      setPeriode(defaultPeriode);
    }
    setError(null);
  }, [open, editingMember, defaultPeriode]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedNama = nama.trim();
    const trimmedJabatan = jabatan.trim();
    const trimmedKelas = kelas.trim();
    const trimmedPeriode = periode.trim();

    if (trimmedNama.length < LIMITS.NAMA_MIN) {
      setError('Nama anggota wajib diisi.');
      return;
    }
    if (trimmedJabatan.length < LIMITS.JABATAN_MIN) {
      setError('Jabatan atau divisi wajib diisi.');
      return;
    }
    if (trimmedKelas.length < LIMITS.KELAS_MIN) {
      setError('Kelas wajib diisi.');
      return;
    }
    if (trimmedPeriode.length < LIMITS.PERIODE_MIN || !PATTERNS.PERIODE.test(trimmedPeriode)) {
      setError('Format periode gunakan angka dan garis miring, contoh: 2026/2027.');
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit({
        nama: trimmedNama,
        organisasi,
        jabatan: trimmedJabatan,
        kelas: trimmedKelas,
        periode: trimmedPeriode,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data anggota.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
          <div>
            <h2 id="member-modal-title" className="text-base font-semibold text-cream-900">
              {editingMember ? 'Edit Data Anggota' : 'Tambah Anggota Baru'}
            </h2>
            <p className="text-xs text-cream-500 mt-0.5">
              {editingMember
                ? 'Perbarui identitas tanpa mengubah akumulasi poin.'
                : 'Setiap anggota baru otomatis mendapat modal 100 poin (Status Aman).'}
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
            <label htmlFor="member-nama" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="member-nama"
              type="text"
              required
              maxLength={LIMITS.NAMA_MAX}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Alika Putri Fitriani"
              className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-cream-700 mb-1.5">Organisasi</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-cream-100 rounded-lg">
                {(['OSIS', 'MPK'] as Organisasi[]).map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() => {
                      setOrganisasi(org);
                      if (!getFlatJabatanOptionsForOrg(org).includes(jabatan)) {
                        setJabatan('Anggota');
                      }
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      organisasi === org
                        ? 'bg-burgundy-700 text-white shadow-sm'
                        : 'text-cream-600 hover:text-burgundy-900'
                    }`}
                  >
                    {org}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="member-kelas" className="block text-xs font-semibold text-cream-700 mb-1.5">
                Kelas
              </label>
              <input
                id="member-kelas"
                type="text"
                required
                maxLength={LIMITS.KELAS_MAX}
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="Contoh: XI MIPA 1"
                className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="member-jabatan" className="block text-xs font-semibold text-cream-700 mb-1.5">
                Jabatan
              </label>
              <select
                id="member-jabatan"
                required
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg bg-white text-cream-900 focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
              >
                {jabatan && !getFlatJabatanOptionsForOrg(organisasi).includes(jabatan) && (
                  <option value={jabatan}>{jabatan}</option>
                )}
                {getJabatanGroupsForOrg(organisasi).map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="member-periode" className="block text-xs font-semibold text-cream-700 mb-1.5">
                Periode Kepengurusan
              </label>
              <input
                id="member-periode"
                type="text"
                required
                maxLength={LIMITS.PERIODE_MAX}
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
              />
            </div>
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
              {isSaving ? 'Menyimpan...' : editingMember ? 'Simpan Perubahan' : 'Tambah Anggota'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
