import { useMemo, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { LIMITS, PATTERNS, SUPER_ADMIN_EMAIL } from '../lib/constants';
import { parseBulkViewerInput, validateDangerPin, type ParsedViewerRow } from '../lib/security';
import type {
  AdminDivisi,
  AdminEmail,
  AllowedViewer,
  Organisasi,
  SystemStatus,
  ViewerDivisi,
} from '../types';

type AccessSubTab = 'admins' | 'viewers' | 'security';

interface AdminManagementViewProps {
  adminEmails: AdminEmail[];
  allowedViewers: AllowedViewer[];
  systemStatus: SystemStatus;
  onAddAdmin: (email: string, divisi: AdminDivisi, label: string) => Promise<void>;
  onRemoveAdmin: (email: string) => void;
  onAddViewer: (row: ParsedViewerRow) => Promise<void>;
  onImportViewers: (rows: ParsedViewerRow[]) => Promise<number>;
  onRemoveViewer: (email: string) => void;
  onToggleSystemLock: (isLocked: boolean, reason: string) => Promise<void>;
  onSaveDangerPin: (rawPin: string) => Promise<void>;
  onDisableDangerPin: () => Promise<void>;
}

export function AdminManagementView({
  adminEmails,
  allowedViewers,
  systemStatus,
  onAddAdmin,
  onRemoveAdmin,
  onAddViewer,
  onImportViewers,
  onRemoveViewer,
  onToggleSystemLock,
  onSaveDangerPin,
  onDisableDangerPin,
}: AdminManagementViewProps) {
  const [subTab, setSubTab] = useState<AccessSubTab>('admins');

  // Admin form state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminDivisi, setAdminDivisi] = useState<AdminDivisi>('BPH');
  const [adminLabel, setAdminLabel] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSuccess, setAdminSuccess] = useState<string | null>(null);
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);

  // Viewer single form state
  const [viewerEmail, setViewerEmail] = useState('');
  const [viewerNama, setViewerNama] = useState('');
  const [viewerOrg, setViewerOrg] = useState<Organisasi>('OSIS');
  const [viewerDivisi, setViewerDivisi] = useState<ViewerDivisi>('Umum');
  const [viewerSearch, setViewerSearch] = useState('');
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewerSuccess, setViewerSuccess] = useState<string | null>(null);
  const [isSavingViewer, setIsSavingViewer] = useState(false);

  // Viewer bulk import state
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [isImportingBulk, setIsImportingBulk] = useState(false);

  // Danger PIN state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [isSavingPin, setIsSavingPin] = useState(false);

  // Emergency lock state
  const [lockReason, setLockReason] = useState(systemStatus.reason ?? '');
  const [lockError, setLockError] = useState<string | null>(null);
  const [lockSuccess, setLockSuccess] = useState<string | null>(null);
  const [isTogglingLock, setIsTogglingLock] = useState(false);

  const bulkPreview = useMemo(() => parseBulkViewerInput(bulkText), [bulkText]);

  const filteredViewers = useMemo(() => {
    const q = viewerSearch.trim().toLowerCase();
    if (!q) return allowedViewers;
    return allowedViewers.filter(
      (v) =>
        v.nama.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.organisasi.toLowerCase().includes(q) ||
        v.divisi.toLowerCase().includes(q),
    );
  }, [allowedViewers, viewerSearch]);

  const handleAddAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setAdminSuccess(null);
    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!PATTERNS.EMAIL.test(cleanEmail)) {
      setAdminError('Format email Google tidak valid.');
      return;
    }
    if (cleanEmail === SUPER_ADMIN_EMAIL.toLowerCase()) {
      setAdminError('Email tersebut sudah terdaftar sebagai Admin Utama.');
      return;
    }
    setIsSavingAdmin(true);
    try {
      await onAddAdmin(cleanEmail, adminDivisi, adminLabel.trim());
      setAdminEmail('');
      setAdminLabel('');
      setAdminSuccess(`Admin ${adminDivisi} berhasil ditambahkan: ${cleanEmail}`);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Gagal menambahkan admin.');
    } finally {
      setIsSavingAdmin(false);
    }
  };

  const handleAddViewerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setViewerError(null);
    setViewerSuccess(null);
    const cleanEmail = viewerEmail.trim().toLowerCase();
    const cleanNama = viewerNama.trim();
    if (!PATTERNS.EMAIL.test(cleanEmail)) {
      setViewerError('Format email Google tidak valid.');
      return;
    }
    if (!cleanNama) {
      setViewerError('Nama anggota wajib diisi.');
      return;
    }
    setIsSavingViewer(true);
    try {
      await onAddViewer({
        email: cleanEmail,
        nama: cleanNama,
        organisasi: viewerOrg,
        divisi: viewerOrg === 'OSIS' ? 'Umum' : viewerDivisi,
      });
      setViewerEmail('');
      setViewerNama('');
      setViewerSuccess(`Akses lihat ditambahkan untuk ${cleanNama} (${cleanEmail}).`);
    } catch (err) {
      setViewerError(err instanceof Error ? err.message : 'Gagal menambahkan viewer.');
    } finally {
      setIsSavingViewer(false);
    }
  };

  const handleBulkImportSubmit = async () => {
    if (bulkPreview.valid.length === 0) return;
    setViewerError(null);
    setViewerSuccess(null);
    setIsImportingBulk(true);
    try {
      const count = await onImportViewers(bulkPreview.valid);
      setBulkText('');
      setShowBulkImport(false);
      setViewerSuccess(`Berhasil mengimpor ${count} akun Mode Lihat OSIS/MPK.`);
    } catch (err) {
      setViewerError(err instanceof Error ? err.message : 'Gagal mengimpor daftar email.');
    } finally {
      setIsImportingBulk(false);
    }
  };

  const handleSavePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);
    const check = validateDangerPin(newPin);
    if (!check.valid) {
      setPinError(check.error || 'PIN tidak valid.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinError('Konfirmasi PIN tidak cocok.');
      return;
    }
    setIsSavingPin(true);
    try {
      await onSaveDangerPin(newPin);
      setNewPin('');
      setConfirmPin('');
      setPinSuccess('PIN keamanan aksi sensitif berhasil disimpan dan aktif.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleDisablePin = async () => {
    setPinError(null);
    setPinSuccess(null);
    setIsSavingPin(true);
    try {
      await onDisableDangerPin();
      setPinSuccess('PIN aksi sensitif telah dinonaktifkan.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Gagal menonaktifkan PIN.');
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleToggleLock = async () => {
    setLockError(null);
    setLockSuccess(null);
    setIsTogglingLock(true);
    const nextState = !systemStatus.isLocked;
    try {
      await onToggleSystemLock(nextState, lockReason);
      setLockSuccess(
        nextState
          ? 'Mode kunci darurat AKTIF. Semua admin BPH/3A diblokir dari perubahan data.'
          : 'Mode kunci darurat dimatikan. Admin BPH/3A dapat kembali menginput data.',
      );
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Gagal memperbarui status kunci darurat.');
    } finally {
      setIsTogglingLock(false);
    }
  };

  const tabs: { id: AccessSubTab; label: string; count?: number }[] = [
    { id: 'admins', label: 'Admin BPH & 3A', count: adminEmails.length },
    { id: 'viewers', label: 'Akses Lihat OSIS/MPK', count: allowedViewers.length },
    { id: 'security', label: 'PIN & Kunci Darurat' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Sub-navigation underline tabs */}
      <div className="border-b border-cream-200 flex items-center gap-6 overflow-x-auto">
        {tabs.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`pb-3 text-sm font-semibold border-b-2 transition-colors duration-150 whitespace-nowrap flex items-center gap-2 ${
                active
                  ? 'border-burgundy-700 text-burgundy-900'
                  : 'border-transparent text-cream-500 hover:text-cream-900'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    active ? 'text-burgundy-700' : 'text-cream-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ADMIN BPH & 3A */}
      {subTab === 'admins' && (
        <div className="space-y-5">
          {/* Sole Super Admin Info */}
          <div className="p-5 bg-white border border-cream-200 rounded-xl flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-burgundy-50 border border-burgundy-100 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-burgundy-700" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-cream-900">Admin Utama (Tetap)</h2>
                <p className="text-xs font-mono text-burgundy-800 mt-0.5">{SUPER_ADMIN_EMAIL}</p>
                <p className="text-xs text-cream-500 mt-1">
                  Satu-satunya akun yang berhak mengangkat/mencabut admin BPH & 3A, mengatur akses
                  lihat, mengubah PIN, mengaktifkan kunci darurat, dan melihat log aktivitas.
                </p>
              </div>
            </div>
          </div>

          {/* Add Admin Form */}
          <div className="p-5 bg-white border border-cream-200 rounded-xl">
            <h2 className="text-sm font-semibold text-cream-900">Tambah Admin BPH atau 3A</h2>
            <p className="text-xs text-cream-500 mt-0.5">
              Hanya email Google di bawah ini yang dapat menambah anggota dan mencatat pelanggaran.
            </p>

            <form onSubmit={handleAddAdminSubmit} className="mt-4 space-y-3">
              {adminError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {adminError}
                </div>
              )}
              {adminSuccess && (
                <div className="px-3 py-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {adminSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  maxLength={LIMITS.EMAIL_MAX}
                  placeholder="nama.admin@gmail.com"
                  className="sm:col-span-5 px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
                <select
                  value={adminDivisi}
                  onChange={(e) => setAdminDivisi(e.target.value as AdminDivisi)}
                  className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                >
                  <option value="BPH">Divisi BPH</option>
                  <option value="3A">Divisi 3A</option>
                </select>
                <input
                  type="text"
                  value={adminLabel}
                  onChange={(e) => setAdminLabel(e.target.value)}
                  maxLength={LIMITS.LABEL_MAX}
                  placeholder="Nama / jabatan (opsional)"
                  className="sm:col-span-4 px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingAdmin}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isSavingAdmin ? 'Menyimpan...' : 'Angkat Jadi Admin'}
                </button>
              </div>
            </form>
          </div>

          {/* Admin List */}
          <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-cream-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-cream-900">Daftar Admin Aktif</h3>
              <span className="text-xs font-mono tabular-nums text-cream-500">
                {adminEmails.length} akun
              </span>
            </div>

            {adminEmails.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-cream-500">
                Belum ada admin BPH atau 3A yang ditambahkan.
              </div>
            ) : (
              <div className="divide-y divide-cream-200">
                {adminEmails.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-burgundy-50/40 transition-colors duration-150"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-mono font-medium text-cream-900 truncate">
                        {item.email}
                      </div>
                      <div className="text-xs text-cream-500 mt-0.5 flex items-center gap-1.5">
                        <span className="font-semibold text-burgundy-800">
                          Admin {item.divisi}
                        </span>
                        {item.label && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRemoveAdmin(item.email)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors duration-150 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Cabut
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ALLOWED VIEWERS (OSIS / MPK) */}
      {subTab === 'viewers' && (
        <div className="space-y-5">
          <div className="p-5 bg-white border border-cream-200 rounded-xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-cream-900">
                  Daftarkan Email Mode Lihat OSIS / MPK
                </h2>
                <p className="text-xs text-cream-500 mt-0.5">
                  OSIS hanya bisa melihat poin OSIS, MPK melihat MPK, dan MPK BPH/3A melihat
                  keduanya. Akun di luar daftar akan ditolak otomatis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkImport((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-burgundy-800 bg-burgundy-50 border border-burgundy-200 rounded-lg hover:bg-burgundy-100 transition-colors duration-150 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                {showBulkImport ? 'Tutup Impor Massal' : 'Impor Massal CSV'}
              </button>
            </div>

            {viewerError && (
              <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {viewerError}
              </div>
            )}
            {viewerSuccess && (
              <div className="px-3 py-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                {viewerSuccess}
              </div>
            )}

            {showBulkImport ? (
              <div className="p-4 rounded-xl bg-cream-50 border border-cream-200 space-y-3">
                <div className="text-xs text-cream-700 leading-relaxed">
                  Tempel satu baris per akun dengan format:{' '}
                  <span className="font-mono font-semibold text-burgundy-900">
                    email,nama,organisasi,divisi
                  </span>
                  . Contoh: <span className="font-mono">andi@gmail.com,Andi,OSIS,Umum</span> atau{' '}
                  <span className="font-mono">sari@gmail.com,Sari,MPK,BPH</span>.
                </div>
                <textarea
                  rows={5}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'email,nama,organisasi,divisi\ncontoh1@gmail.com,Budi,OSIS,Umum\ncontoh2@gmail.com,Rina,MPK,3A'}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
                {bulkText.trim() && (
                  <div className="text-xs text-cream-600 space-y-1">
                    <div>
                      Terdeteksi{' '}
                      <span className="font-mono font-semibold text-emerald-700">
                        {bulkPreview.valid.length} valid
                      </span>
                      {bulkPreview.invalid.length > 0 && (
                        <>
                          {' · '}
                          <span className="font-mono font-semibold text-red-700">
                            {bulkPreview.invalid.length} bermasalah
                          </span>
                        </>
                      )}
                    </div>
                    {bulkPreview.invalid.slice(0, 3).map((err) => (
                      <div key={err.line} className="text-[11px] text-red-700 font-mono">
                        Baris {err.line}: {err.reason}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isImportingBulk || bulkPreview.valid.length === 0}
                    onClick={() => void handleBulkImportSubmit()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {isImportingBulk
                      ? 'Mengimpor...'
                      : `Impor ${bulkPreview.valid.length} Email`}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddViewerSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="email"
                    required
                    value={viewerEmail}
                    onChange={(e) => setViewerEmail(e.target.value)}
                    maxLength={LIMITS.EMAIL_MAX}
                    placeholder="anggota@gmail.com"
                    className="sm:col-span-4 px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                  />
                  <input
                    type="text"
                    required
                    value={viewerNama}
                    onChange={(e) => setViewerNama(e.target.value)}
                    maxLength={LIMITS.NAMA_MAX}
                    placeholder="Nama lengkap"
                    className="sm:col-span-3 px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                  />
                  <select
                    value={viewerOrg}
                    onChange={(e) => {
                      const nextOrg = e.target.value as Organisasi;
                      setViewerOrg(nextOrg);
                      if (nextOrg === 'OSIS') setViewerDivisi('Umum');
                    }}
                    className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                  >
                    <option value="OSIS">OSIS</option>
                    <option value="MPK">MPK</option>
                  </select>
                  <select
                    value={viewerOrg === 'OSIS' ? 'Umum' : viewerDivisi}
                    onChange={(e) => setViewerDivisi(e.target.value as ViewerDivisi)}
                    disabled={viewerOrg === 'OSIS'}
                    className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700 disabled:bg-cream-100 disabled:text-cream-500"
                  >
                    <option value="Umum">Umum (organisasi sendiri)</option>
                    {viewerOrg === 'MPK' && <option value="BPH">BPH (lihat semua)</option>}
                    {viewerOrg === 'MPK' && <option value="3A">3A (lihat semua)</option>}
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingViewer}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isSavingViewer ? 'Menyimpan...' : 'Tambah Akses Lihat'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-cream-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-burgundy-700" />
                <h3 className="text-sm font-semibold text-cream-900">Daftar Email Terdaftar</h3>
                <span className="text-xs font-mono tabular-nums text-cream-500">
                  {allowedViewers.length}
                </span>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-cream-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={viewerSearch}
                  onChange={(e) => setViewerSearch(e.target.value)}
                  placeholder="Cari nama, email, organisasi..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
              </div>
            </div>

            {filteredViewers.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-cream-500">
                {allowedViewers.length === 0
                  ? 'Belum ada email anggota OSIS/MPK yang didaftarkan.'
                  : 'Tidak ada hasil sesuai kata kunci pencarian.'}
              </div>
            ) : (
              <div className="divide-y divide-cream-200">
                {filteredViewers.map((viewer) => {
                  const fullScope =
                    viewer.organisasi === 'MPK' &&
                    (viewer.divisi === 'BPH' || viewer.divisi === '3A');
                  return (
                    <div
                      key={viewer.id}
                      className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-burgundy-50/40 transition-colors duration-150"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-cream-900 truncate">
                          {viewer.nama}
                        </div>
                        <div className="text-xs text-cream-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono truncate">{viewer.email}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-burgundy-800">
                            {viewer.organisasi}
                            {viewer.divisi !== 'Umum' ? ` ${viewer.divisi}` : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{fullScope ? 'Lihat OSIS & MPK' : `Khusus ${viewer.organisasi}`}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onRemoveViewer(viewer.email)}
                        className="p-2 text-cream-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors duration-150 shrink-0"
                        title="Hapus akses lihat"
                        aria-label={`Hapus akses lihat ${viewer.email}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PIN & EMERGENCY LOCK */}
      {subTab === 'security' && (
        <div className="space-y-5">
          {/* Emergency Lock Card */}
          <div className="p-6 bg-white border border-cream-200 rounded-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                    systemStatus.isLocked
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}
                >
                  {systemStatus.isLocked ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Unlock className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-cream-900">
                    Mode Kunci Darurat (Admin Utama)
                  </h2>
                  <p className="text-xs text-cream-600 mt-0.5 leading-relaxed">
                    Saat aktif, seluruh perubahan data oleh admin BPH & 3A diblokir langsung oleh
                    server Firestore. Hanya akun Admin Utama yang tetap bisa mengelola data.
                  </p>
                  <p className="text-xs font-semibold mt-1.5">
                    Status saat ini:{' '}
                    <span
                      className={
                        systemStatus.isLocked ? 'text-red-700' : 'text-emerald-700'
                      }
                    >
                      {systemStatus.isLocked ? 'TERKUNCI' : 'Normal (Terbuka)'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {lockError && (
              <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {lockError}
              </div>
            )}
            {lockSuccess && (
              <div className="px-3 py-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                {lockSuccess}
              </div>
            )}

            <div className="space-y-3 pt-1">
              <div>
                <label
                  htmlFor="lock-reason"
                  className="block text-xs font-semibold text-cream-700 mb-1"
                >
                  Catatan alasan (opsional, ditampilkan ke admin lain)
                </label>
                <input
                  id="lock-reason"
                  type="text"
                  maxLength={LIMITS.LOCK_REASON_MAX}
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  placeholder="Contoh: Sedang evaluasi akhir semester / audit poin"
                  className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
              </div>

              <button
                type="button"
                disabled={isTogglingLock}
                onClick={() => void handleToggleLock()}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors duration-150 disabled:opacity-60 ${
                  systemStatus.isLocked
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {systemStatus.isLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    {isTogglingLock ? 'Memproses...' : 'Buka Kunci Darurat'}
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    {isTogglingLock ? 'Memproses...' : 'Aktifkan Kunci Darurat'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Danger Action PIN Card */}
          <div className="p-6 bg-white border border-cream-200 rounded-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-burgundy-50 border border-burgundy-100 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-burgundy-700" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-cream-900">
                    PIN Konfirmasi Aksi Sensitif
                  </h2>
                  <p className="text-xs text-cream-600 mt-0.5 leading-relaxed">
                    Disimpan terenkripsi (SHA-256). Jika aktif, admin BPH & 3A wajib memasukkan PIN
                    ini saat mengarsipkan anggota, menghapus pelanggaran, atau mereset poin ke 100.
                  </p>
                  <p className="text-xs font-semibold mt-1.5">
                    Status:{' '}
                    <span
                      className={
                        systemStatus.dangerPinEnabled ? 'text-emerald-700' : 'text-amber-700'
                      }
                    >
                      {systemStatus.dangerPinEnabled ? 'Aktif' : 'Belum diaktifkan'}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSavePinSubmit} className="space-y-3">
              {pinError && (
                <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {pinError}
                </div>
              )}
              {pinSuccess && (
                <div className="px-3 py-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {pinSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder={
                      systemStatus.dangerPinEnabled
                        ? 'PIN baru (min. 4 karakter)'
                        : 'Buat PIN baru (min. 4 karakter)'
                    }
                    className="w-full pr-10 pl-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-cream-500 hover:text-burgundy-800"
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <input
                  type={showPin ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Ulangi PIN baru"
                  className="w-full px-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={isSavingPin}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 disabled:opacity-60"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {isSavingPin
                    ? 'Menyimpan...'
                    : systemStatus.dangerPinEnabled
                      ? 'Perbarui PIN'
                      : 'Aktifkan PIN'}
                </button>
                {systemStatus.dangerPinEnabled && (
                  <button
                    type="button"
                    disabled={isSavingPin}
                    onClick={() => void handleDisablePin()}
                    className="px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors duration-150 disabled:opacity-60"
                  >
                    Nonaktifkan PIN
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
