import { useMemo, useState, type ChangeEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { DEFAULT_PERIODE, LIMITS, PATTERNS } from '../lib/constants';
import { parseBulkMembersText } from '../lib/csv';
import type { MemberFormInput, Organisasi } from '../types';

interface ImportMembersModalProps {
  open: boolean;
  defaultPeriode?: string;
  onClose: () => void;
  onImport: (rows: MemberFormInput[]) => Promise<number>;
}

const PLACEHOLDER_TEXT = `NAMA	ORGANISASI
Alika Putri Fitriani	MPK
Mohammad Nabiil Hisyaam	OSIS`;

export function ImportMembersModal({
  open,
  defaultPeriode = DEFAULT_PERIODE,
  onClose,
  onImport,
}: ImportMembersModalProps) {
  const [rawText, setRawText] = useState('');
  const [defaultOrg, setDefaultOrg] = useState<Organisasi>('OSIS');
  const [periode, setPeriode] = useState(defaultPeriode);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const parsedRows = useMemo(
    () => parseBulkMembersText(rawText, defaultOrg),
    [rawText, defaultOrg],
  );

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRawText(content);
      setError(null);
    } catch {
      setError('Gagal membaca berkas CSV.');
    }
    e.target.value = '';
  };

  const handleSubmit = async () => {
    setError(null);
    if (parsedRows.length === 0) {
      setError('Belum ada baris anggota yang terbaca. Tempel data dari Excel/Google Sheets atau unggah file CSV.');
      return;
    }

    const cleanPeriode = periode.trim();
    if (cleanPeriode.length < LIMITS.PERIODE_MIN || !PATTERNS.PERIODE.test(cleanPeriode)) {
      setError('Format periode tidak valid. Gunakan contoh: 2026/2027.');
      return;
    }

    setIsSaving(true);
    try {
      await onImport(
        parsedRows.map((row) => ({
          nama: row.nama,
          organisasi: row.organisasi,
          jabatan: row.jabatan,
          kelas: row.kelas,
          periode: cleanPeriode,
        })),
      );
      setRawText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor data anggota.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between">
          <div>
            <h2 id="import-modal-title" className="text-base font-semibold text-cream-900">
              Impor Anggota dari Excel / Google Sheets / CSV
            </h2>
            <p className="text-xs text-cream-500 mt-0.5">
              Salin baris dari spreadsheet (Nama, Organisasi, Jabatan, Kelas) lalu tempel di bawah.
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

        <div className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="block text-xs font-semibold text-cream-700 mb-1.5">
                Default Organisasi
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-cream-100 rounded-lg w-36">
                {(['OSIS', 'MPK'] as Organisasi[]).map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() => setDefaultOrg(org)}
                    className={`py-1 text-xs font-semibold rounded-md transition-colors ${
                      defaultOrg === org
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
              <label htmlFor="import-periode" className="block text-xs font-semibold text-cream-700 mb-1.5">
                Periode
              </label>
              <input
                id="import-periode"
                type="text"
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                maxLength={LIMITS.PERIODE_MAX}
                className="w-36 px-3 py-1.5 text-sm font-mono tabular-nums border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
              />
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 cursor-pointer ml-auto transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Pilih File CSV</span>
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label htmlFor="bulk-text" className="block text-xs font-semibold text-cream-700 mb-1.5">
              Tempel Data Tabel (maks. 100 baris sekali impor)
            </label>
            <textarea
              id="bulk-text"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={PLACEHOLDER_TEXT}
              className="w-full px-3 py-2 text-xs font-mono border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>

          {parsedRows.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-cream-700">
                  Pratinjau ({Math.min(parsedRows.length, 100)} anggota siap disimpan)
                </span>
                <span className="text-xs text-cream-500">Modal awal otomatis 100 poin</span>
              </div>
              <div className="border border-cream-200 rounded-lg overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-cream-50 border-b border-cream-200 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-semibold text-cream-600">No</th>
                      <th className="px-3 py-2 font-semibold text-cream-600">Nama</th>
                      <th className="px-3 py-2 font-semibold text-cream-600">Org</th>
                      <th className="px-3 py-2 font-semibold text-cream-600">Jabatan</th>
                      <th className="px-3 py-2 font-semibold text-cream-600">Kelas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {parsedRows.slice(0, 100).map((row, idx) => (
                      <tr key={`${row.nama}-${idx}`} className="bg-white">
                        <td className="px-3 py-1.5 font-mono tabular-nums text-cream-500">{idx + 1}</td>
                        <td className="px-3 py-1.5 font-medium text-cream-900">{row.nama}</td>
                        <td className="px-3 py-1.5 text-burgundy-800 font-medium">{row.organisasi}</td>
                        <td className="px-3 py-1.5 text-cream-600">{row.jabatan}</td>
                        <td className="px-3 py-1.5 text-cream-600">{row.kelas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-cream-50 border-t border-cream-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving || parsedRows.length === 0}
            className="px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Mengimpor...' : `Impor ${Math.min(parsedRows.length, 100)} Anggota`}
          </button>
        </div>
      </div>
    </div>
  );
}
