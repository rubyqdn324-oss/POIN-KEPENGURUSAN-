import { useMemo, useState, type FormEvent } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import {
  createDefaultIdentity,
  getJabatanOptionsForSelection,
  getKomisiOptionsForOrg,
  validateUserIdentity,
} from '../lib/identity';
import type { Organisasi, UserIdentity } from '../types';

interface LoginScreenProps {
  initialIdentity?: UserIdentity | null;
  onGoogleSignIn: (identity: UserIdentity) => Promise<void>;
  onSignOut?: () => Promise<void>;
  isAuthBusy: boolean;
  authError: string | null;
  unauthorizedEmail?: string | null;
  logoutNotice?: string | null;
}

function GoogleIcon() {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="gsi-material-button-icon"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function LoginScreen({
  initialIdentity,
  onGoogleSignIn,
  onSignOut,
  isAuthBusy,
  authError,
  unauthorizedEmail,
  logoutNotice,
}: LoginScreenProps) {
  const defaultId = useMemo(() => initialIdentity ?? createDefaultIdentity('MPK'), [initialIdentity]);

  const [nama, setNama] = useState(defaultId.nama);
  const [organisasi, setOrganisasi] = useState<Organisasi>(defaultId.organisasi);
  const [komisiBidang, setKomisiBidang] = useState(defaultId.komisiBidang);
  const [jabatan, setJabatan] = useState(defaultId.jabatan);
  const [formError, setFormError] = useState<string | null>(null);

  const komisiOptions = useMemo(() => getKomisiOptionsForOrg(organisasi), [organisasi]);
  const jabatanOptions = useMemo(
    () => getJabatanOptionsForSelection(organisasi, komisiBidang),
    [organisasi, komisiBidang],
  );

  const handleOrgChange = (nextOrg: Organisasi) => {
    setOrganisasi(nextOrg);
    const nextKomisiList = getKomisiOptionsForOrg(nextOrg);
    const nextKomisi = nextKomisiList[0] ?? 'BPH';
    setKomisiBidang(nextKomisi);
    const nextJabatanList = getJabatanOptionsForSelection(nextOrg, nextKomisi);
    setJabatan(nextJabatanList[0] ?? 'Anggota');
    setFormError(null);
  };

  const handleKomisiChange = (nextKomisi: string) => {
    setKomisiBidang(nextKomisi);
    const nextJabatanList = getJabatanOptionsForSelection(organisasi, nextKomisi);
    setJabatan(nextJabatanList[0] ?? 'Anggota');
    setFormError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const checked = validateUserIdentity({
      nama,
      organisasi,
      komisiBidang,
      jabatan,
    });
    if (!checked.valid || !checked.clean) {
      setFormError(checked.error || 'Lengkapi seluruh data identitas.');
      return;
    }
    void onGoogleSignIn(checked.clean);
  };

  const visibleError = formError || authError;

  return (
    <div className="min-h-screen bg-cream-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm bg-white border border-cream-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Clean Burgundy Header */}
        <div className="px-6 py-5 bg-burgundy-800 text-white flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-burgundy-700 border border-burgundy-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-tight">
              Poin OSIS & MPK
            </h1>
            <p className="text-xs text-burgundy-200 mt-0.5">Identitas & Verifikasi Akun</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {unauthorizedEmail ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-cream-900">Akses Ditolak</h2>
                <p className="text-sm text-cream-600 mt-1.5 leading-relaxed">
                  Akun{' '}
                  <span className="font-mono text-xs font-semibold text-cream-900 break-all">
                    {unauthorizedEmail}
                  </span>{' '}
                  belum terdaftar. Hubungi Admin Utama untuk mendapatkan akses.
                </p>
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  disabled={isAuthBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 disabled:opacity-60"
                >
                  <LogOut className="w-4 h-4" />
                  Ganti Akun Google
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {logoutNotice && (
                <div
                  className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed"
                  role="status"
                >
                  {logoutNotice}
                </div>
              )}

              {visibleError && (
                <div
                  className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
                  role="alert"
                >
                  {visibleError}
                </div>
              )}

              <div>
                <label
                  htmlFor="login-nama"
                  className="block text-xs font-semibold text-cream-700 mb-1.5"
                >
                  Nama Lengkap
                </label>
                <input
                  id="login-nama"
                  type="text"
                  autoComplete="name"
                  required
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Masukkan nama lengkap"
                  disabled={isAuthBusy}
                  className="w-full px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700 disabled:opacity-60"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-cream-700 mb-1.5">
                  Organisasi
                </span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pilih organisasi">
                  {(['OSIS', 'MPK'] as const).map((org) => {
                    const active = organisasi === org;
                    return (
                      <button
                        key={org}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={isAuthBusy}
                        onClick={() => handleOrgChange(org)}
                        className={`py-2 text-sm font-semibold rounded-lg border transition-colors duration-150 ${
                          active
                            ? 'bg-burgundy-700 text-white border-burgundy-700'
                            : 'bg-white text-cream-700 border-cream-300 hover:bg-burgundy-50 hover:text-burgundy-900'
                        }`}
                      >
                        {org}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-komisi"
                  className="block text-xs font-semibold text-cream-700 mb-1.5"
                >
                  {organisasi === 'MPK' ? 'Komisi Bidang' : 'BPH / Sekbid'}
                </label>
                <select
                  id="login-komisi"
                  value={komisiBidang}
                  onChange={(e) => handleKomisiChange(e.target.value)}
                  disabled={isAuthBusy}
                  className="w-full px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700 disabled:opacity-60"
                >
                  {komisiOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="login-jabatan"
                  className="block text-xs font-semibold text-cream-700 mb-1.5"
                >
                  Jabatan
                </label>
                <select
                  id="login-jabatan"
                  value={jabatan}
                  onChange={(e) => {
                    setJabatan(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  disabled={isAuthBusy}
                  className="w-full px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700 disabled:opacity-60"
                >
                  {jabatanOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isAuthBusy}
                  className="gsi-material-button w-full"
                  aria-label="Masuk dengan Google"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <GoogleIcon />
                    <span className="gsi-material-button-contents">
                      {isAuthBusy ? 'Memverifikasi...' : 'Masuk dengan Google'}
                    </span>
                  </div>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
