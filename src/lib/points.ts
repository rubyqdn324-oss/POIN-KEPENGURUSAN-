import { KATEGORI_POIN, POIN_AWAL_DEFAULT } from './constants';
import type { KategoriPelanggaran, PoinMinus, StatusWarning } from '../types';

export function getPoinMinus(kategori: KategoriPelanggaran): PoinMinus {
  return KATEGORI_POIN[kategori];
}

export function calculateSisaPoin(totalPotongan: number, poinAwal = POIN_AWAL_DEFAULT): number {
  const safePotongan = Math.max(0, Math.round(totalPotongan));
  return Math.max(0, poinAwal - safePotongan);
}

/**
 * Ambang batas warning sesuai ketentuan organisasi:
 * - >= 80        : Aman
 * - 60 s/d 79    : Warning Kuning (< 80)
 * - 40 s/d 59    : Warning Merah  (< 60)
 * - 0 s/d 39     : Warning Hitam  (< 40)
 */
export function getWarningStatus(sisaPoin: number): StatusWarning {
  if (sisaPoin < 40) return 'Hitam';
  if (sisaPoin < 60) return 'Merah';
  if (sisaPoin < 80) return 'Kuning';
  return 'Aman';
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTanggalIndo(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const bulan = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${String(d).padStart(2, '0')} ${bulan[(m || 1) - 1] ?? ''} ${y}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
