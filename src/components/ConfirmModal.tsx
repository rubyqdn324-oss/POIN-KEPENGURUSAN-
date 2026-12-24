import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { formatCountdown } from '../lib/security';

interface InactivityLockModalProps {
  open: boolean;
  remainingMs: number;
  onStaySignedIn: () => void;
  onSignOut: () => void;
}

export function InactivityLockModal({
  open,
  remainingMs,
  onStaySignedIn,
  onSignOut,
}: InactivityLockModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/60 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="inactivity-title"
    >
      <div className="w-full max-w-md bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-cream-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4 text-amber-700" />
          </div>
          <div>
            <h2 id="inactivity-title" className="text-base font-semibold text-cream-900">
              Sesi Admin Akan Dikunci Otomatis
            </h2>
            <p className="text-xs text-cream-500 mt-0.5">Tidak ada aktivitas selama beberapa menit</p>
          </div>
        </div>

        <div className="px-6 py-5 space-y-3">
          <p className="text-sm text-cream-600 leading-relaxed">
            Demi melindungi akun admin agar tidak terbuka tanpa pengawasan, sesi Anda akan otomatis
            keluar dalam:
          </p>
          <div className="py-3 px-4 rounded-lg bg-cream-50 border border-cream-200 text-center">
            <span className="font-mono tabular-nums text-3xl font-bold text-burgundy-900">
              {formatCountdown(remainingMs)}
            </span>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-cream-50 border-t border-cream-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-cream-100 transition-colors duration-150 whitespace-nowrap"
          >
            Keluar Sekarang
          </button>
          <button
            type="button"
            onClick={onStaySignedIn}
            className="px-4 py-2 text-xs font-semibold text-white bg-burgundy-700 rounded-lg hover:bg-burgundy-800 transition-colors duration-150 whitespace-nowrap"
          >
            Tetap Masuk
          </button>
        </div>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  requirePin?: boolean;
  pinError?: string | null;
  isProcessing?: boolean;
  onConfirm: (pin?: string) => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  variant = 'danger',
  requirePin = false,
  pinError = null,
  isProcessing = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setShowPin(false);
      setLocalError(null);
    }
  }, [open]);

  if (!open) return null;

  const displayError = localError || pinError;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (requirePin) {
      const clean = pin.trim();
      if (clean.length < 4) {
        setLocalError('Masukkan PIN keamanan aksi minimal 4 karakter.');
        return;
      }
      onConfirm(clean);
      return;
    }
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-burgundy-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white border border-cream-200 rounded-xl shadow-lg overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-cream-200 flex items-center justify-between gap-4">
          <h2 id="confirm-modal-title" className="text-base font-semibold text-cream-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="p-1 text-cream-500 hover:text-burgundy-900 rounded-md hover:bg-burgundy-50 transition-colors duration-150"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-cream-600 leading-relaxed">{description}</p>

          {requirePin && (
            <div className="p-3.5 rounded-lg bg-cream-50 border border-cream-200 space-y-2">
              <label
                htmlFor="confirm-danger-pin"
                className="flex items-center gap-1.5 text-xs font-semibold text-cream-800"
              >
                <KeyRound className="w-3.5 h-3.5 text-burgundy-700" />
                Konfirmasi PIN Aksi Sensitif
              </label>
              <div className="relative">
                <input
                  id="confirm-danger-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="off"
                  autoFocus
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="Masukkan PIN keamanan dari Admin Utama"
                  disabled={isProcessing}
                  className="w-full pr-10 pl-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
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
              {displayError && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {displayError}
                </p>
              )}
            </div>
          )}

          {!requirePin && displayError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {displayError}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-cream-50 border-t border-cream-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="px-4 py-2 text-xs font-semibold text-cream-700 bg-white border border-cream-300 rounded-lg hover:bg-burgundy-50 hover:text-burgundy-900 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={isProcessing}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 disabled:opacity-60 ${
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-burgundy-700 hover:bg-burgundy-800'
            }`}
          >
            {isProcessing ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
