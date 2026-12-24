import {
  LIMITS,
  MPK_BPH_JABATAN_OPTIONS,
  MPK_KOMISI_OPTIONS,
  MPK_KOMBID_JABATAN_OPTIONS,
  OSIS_BPH_JABATAN_OPTIONS,
  OSIS_KOMISI_OPTIONS,
  OSIS_SEKBID_JABATAN_OPTIONS,
} from './constants';
import type { Organisasi, UserIdentity } from '../types';

const IDENTITY_STORAGE_KEY = 'poin_osis_mpk_identity_v1';

export function getKomisiOptionsForOrg(organisasi: Organisasi): string[] {
  return organisasi === 'MPK' ? MPK_KOMISI_OPTIONS : OSIS_KOMISI_OPTIONS;
}

export function getJabatanOptionsForSelection(
  organisasi: Organisasi,
  komisiBidang: string,
): string[] {
  if (organisasi === 'MPK') {
    return komisiBidang === 'BPH' ? MPK_BPH_JABATAN_OPTIONS : MPK_KOMBID_JABATAN_OPTIONS;
  }
  return komisiBidang === 'BPH' ? OSIS_BPH_JABATAN_OPTIONS : OSIS_SEKBID_JABATAN_OPTIONS;
}

export function createDefaultIdentity(organisasi: Organisasi = 'MPK'): UserIdentity {
  const komisiOptions = getKomisiOptionsForOrg(organisasi);
  const komisiBidang = komisiOptions[0] ?? 'BPH';
  const jabatanOptions = getJabatanOptionsForSelection(organisasi, komisiBidang);
  return {
    nama: '',
    organisasi,
    komisiBidang,
    jabatan: jabatanOptions[0] ?? 'Anggota',
  };
}

export function validateUserIdentity(input: UserIdentity): {
  valid: boolean;
  clean?: UserIdentity;
  error?: string;
} {
  const nama = input.nama.trim().replace(/\s+/g, ' ').slice(0, LIMITS.NAMA_MAX);
  if (nama.length < 2) {
    return { valid: false, error: 'Nama lengkap wajib diisi.' };
  }

  const organisasi: Organisasi = input.organisasi === 'OSIS' ? 'OSIS' : 'MPK';
  const komisiOptions = getKomisiOptionsForOrg(organisasi);
  const komisiBidang = komisiOptions.includes(input.komisiBidang)
    ? input.komisiBidang
    : '';
  if (!komisiBidang) {
    return {
      valid: false,
      error: organisasi === 'MPK' ? 'Pilih Komisi Bidang.' : 'Pilih BPH atau Sekbid.',
    };
  }

  const jabatanOptions = getJabatanOptionsForSelection(organisasi, komisiBidang);
  const jabatan = jabatanOptions.includes(input.jabatan) ? input.jabatan : '';
  if (!jabatan) {
    return { valid: false, error: 'Pilih jabatan terlebih dahulu.' };
  }

  return {
    valid: true,
    clean: { nama, organisasi, komisiBidang, jabatan },
  };
}

export function formatIdentitySubtitle(identity: UserIdentity): string {
  return `${identity.jabatan} · ${identity.komisiBidang} · ${identity.organisasi}`;
}

export function formatRecorderFromIdentity(
  identity: UserIdentity | null,
  fallbackName: string,
  fallbackRoleLabel: string,
): string {
  if (identity) {
    const raw = `${identity.nama} (${identity.jabatan} · ${identity.komisiBidang})`;
    return raw.slice(0, LIMITS.DICATAT_OLEH_MAX);
  }
  return `${fallbackName} (${fallbackRoleLabel})`.slice(0, LIMITS.DICATAT_OLEH_MAX);
}

export function loadStoredIdentity(): UserIdentity | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(IDENTITY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserIdentity>;
    if (
      typeof parsed.nama !== 'string' ||
      (parsed.organisasi !== 'OSIS' && parsed.organisasi !== 'MPK') ||
      typeof parsed.komisiBidang !== 'string' ||
      typeof parsed.jabatan !== 'string'
    ) {
      return null;
    }
    const checked = validateUserIdentity({
      nama: parsed.nama,
      organisasi: parsed.organisasi,
      komisiBidang: parsed.komisiBidang,
      jabatan: parsed.jabatan,
    });
    return checked.valid && checked.clean ? checked.clean : null;
  } catch {
    return null;
  }
}

export function saveStoredIdentity(identity: UserIdentity): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function clearStoredIdentity(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(IDENTITY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
