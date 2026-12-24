import type { CategoryConfig, KategoriPelanggaran, PoinMinus, PresetViolation, StatusWarning } from '../types';

export const POIN_AWAL_DEFAULT = 100;
export const DEFAULT_PERIODE = '2026/2027';
export const SUPER_ADMIN_EMAIL = 'rubyqdn324@gmail.com';
export const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 menit
export const INACTIVITY_WARNING_MS = 60 * 1000; // peringatan 60 detik sebelum keluar

// Blueprint validation constants (synchronized with firebase-blueprint.json & firestore.rules)
export const LIMITS = {
  NAMA_MIN: 1,
  NAMA_MAX: 100,
  JABATAN_MIN: 1,
  JABATAN_MAX: 80,
  KELAS_MIN: 1,
  KELAS_MAX: 30,
  PERIODE_MIN: 4,
  PERIODE_MAX: 20,
  DESKRIPSI_MIN: 3,
  DESKRIPSI_MAX: 300,
  CATATAN_MAX: 300,
  DICATAT_OLEH_MAX: 100,
  EMAIL_MIN: 5,
  EMAIL_MAX: 120,
  LABEL_MAX: 80,
  PIN_MIN: 4,
  PIN_MAX: 64,
  LOCK_REASON_MAX: 200,
  AUDIT_TARGET_MAX: 140,
  AUDIT_SUMMARY_MAX: 240,
} as const;

export const PATTERNS = {
  ID: /^[a-zA-Z0-9_\-]+$/,
  PERIODE: /^[0-9/\- ]+$/,
  TANGGAL: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  EMAIL: /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/,
} as const;

export const KATEGORI_POIN: Record<KategoriPelanggaran, PoinMinus> = {
  Ringan: 4,
  Sedang: 8,
  Berat: 12,
  'Sangat Berat': 24,
};

export const KATEGORI_LIST: CategoryConfig[] = [
  {
    kategori: 'Ringan',
    poinMinus: 4,
    label: 'Ringan (−4 poin)',
    contoh: [],
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
  },
  {
    kategori: 'Sedang',
    poinMinus: 8,
    label: 'Sedang (−8 poin)',
    contoh: [],
    textClass: 'text-orange-700',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
  },
  {
    kategori: 'Berat',
    poinMinus: 12,
    label: 'Berat (−12 poin)',
    contoh: [],
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
  },
  {
    kategori: 'Sangat Berat',
    poinMinus: 24,
    label: 'Sangat Berat (−24 poin)',
    contoh: [],
    textClass: 'text-red-800',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-300',
  },
];

export const PRESET_VIOLATIONS: PresetViolation[] = [];

export interface WarningMeta {
  status: StatusWarning;
  label: string;
  shortLabel: string;
  range: string;
  description: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  barClass: string;
  rowTintClass: string;
}

export const WARNING_META: Record<StatusWarning, WarningMeta> = {
  Aman: {
    status: 'Aman',
    label: 'Aman',
    shortLabel: 'Aman',
    range: '80 – 100 poin',
    description: 'Keaktifan dan disiplin masih berada di batas aman.',
    textClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    barClass: 'bg-emerald-600',
    rowTintClass: '',
  },
  Kuning: {
    status: 'Kuning',
    label: 'Warning Kuning',
    shortLabel: 'Kuning',
    range: '60 – 79 poin (< 80)',
    description: 'Teguran lisan / pembinaan ringan oleh BPH dan MPK.',
    textClass: 'text-amber-800',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
    barClass: 'bg-amber-500',
    rowTintClass: 'bg-amber-50/30',
  },
  Merah: {
    status: 'Merah',
    label: 'Warning Merah',
    shortLabel: 'Merah',
    range: '40 – 59 poin (< 60)',
    description: 'Surat peringatan tertulis dan pemanggilan oleh Pembina.',
    textClass: 'text-red-800',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-300',
    barClass: 'bg-red-600',
    rowTintClass: 'bg-red-50/30',
  },
  Hitam: {
    status: 'Hitam',
    label: 'Warning Hitam',
    shortLabel: 'Hitam',
    range: '0 – 39 poin (< 40)',
    description: 'Sidang evaluasi khusus / penonaktifan atau pemberhentian jabatan.',
    textClass: 'text-white',
    bgClass: 'bg-slate-900',
    borderClass: 'border-slate-900',
    barClass: 'bg-slate-900',
    rowTintClass: 'bg-slate-100/70',
  },
};

export const WARNING_ORDER: StatusWarning[] = ['Aman', 'Kuning', 'Merah', 'Hitam'];

export interface RosterEntry {
  nama: string;
  organisasi: 'OSIS' | 'MPK';
  jabatan: string;
  kelas: string;
}

export const OFFICIAL_ROSTER: RosterEntry[] = [
  // MPK (30 anggota)
  { nama: 'Alika Putri Fitriani', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Reynathan Oktavian Efendy', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Raissa Malika Jasmine Nurrahman', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Reysha Nathania Augustin', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Zulfa Khairunnisa', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Raisyah Nur Aini Gunawan', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Areta Tiyyan Afanin', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Futuh Muhammad Azmi', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Kirana Syifa Nareswari', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Livina Priscila Oktaviani', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Muhammad Arief Putra Widjayanto', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Ruby Queeny Dzikra Nurhakim', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Kayla Suryani', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Nur Rahmah Sabila', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Ikeyza Reydhani Putra', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Keyza Risfania Rahmawan', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Labiq Fauzan Putra Firdaus', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Rizky Abdi Raditya Putra Firmansyah', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Mochammad Baihaqi Kaizan', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: "Naura Syfa'atuludhma", organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Raden Jaksa Wisana', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Afrinnisa Anugrah Ardiansyah', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: "Hizkylla Muhammad Rifa'i", organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Nashrul Amri Asysyauqi', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Muhammad Arkaan Firdaus', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Zaira Putri Hanafia', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Azalia Belva Putri Ganjar', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Keiyra Putri Shalihah', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Qeano Aprilio Shaputra', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Debi Kania Alinda', organisasi: 'MPK', jabatan: 'Anggota', kelas: '-' },

  // OSIS (35 anggota)
  { nama: 'Mohammad Nabiil Hisyaam', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Irvana Waza Putra Ananda', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Anugrah Fadil Fitriyanto', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Desta Sakti Anugrah Sudrajat', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Khansa Adara Sambas', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Manuella Petra Airin Larasati', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Naura Hasna Zahira', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Horatio de pato Jeconia Tolandang', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Denia Putri Fitria Alviany', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Quinsya Alifi Raditya', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Adriana Larasati Susanto', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Imel Nisrina Azkia Maulida', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Nesha Callysta Andrya', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Maisya Kirana Salsabila', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Dania Zahra Setiawati Effendi', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Freya Anjani Dwiagsa', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Kevin Raspati Elvandio Gulo', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Rizqia Viza Ramadhani', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Muhammad Akmal Ramdanish', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Cheryl Shaylaisya Fatimah', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Tiara Khawarizmi Nur Izzati', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Marisha Elvira Azzahra Sulistyar', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Jeremia Jhonatan Karundeng', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Adhinara Fidlan Syahreza', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Dhamar Tyas Permana', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Nadia Hasanah Kusumaningtyas', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Ulfy Annisa Putri', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Muhammad Sechan Faridz', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Abela Natasya', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Shellvia Putri Andiena', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Khanza Dzakira Zamurudhan', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Claranissa Qurratuain', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Fakhry Mubarak', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Kimberly Elcedo Coelho', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
  { nama: 'Salsabila Nur Talitha', organisasi: 'OSIS', jabatan: 'Anggota', kelas: '-' },
];

export const OFFICIAL_ROSTER_COUNTS = {
  total: OFFICIAL_ROSTER.length,
  mpk: OFFICIAL_ROSTER.filter((m) => m.organisasi === 'MPK').length,
  osis: OFFICIAL_ROSTER.filter((m) => m.organisasi === 'OSIS').length,
} as const;

export interface AllowedAdminProfile {
  fullName: string;
  aliases: string[];
}

export const ALLOWED_ADMIN_PROFILES: AllowedAdminProfile[] = [
  { fullName: 'Reynathan Oktavian Efendy', aliases: ['reynathan'] },
  { fullName: 'Kayla Suryani', aliases: ['kayla'] },
  { fullName: 'Ruby Queeny Dzikra Nurhakim', aliases: ['ruby'] },
  { fullName: 'Zulfa Khairunnisa', aliases: ['zulfa'] },
  { fullName: 'Reysha Nathania Augustin', aliases: ['reysha'] },
  { fullName: 'Livina Priscila Oktaviani', aliases: ['livina'] },
  { fullName: 'Afrinnisa Anugrah Ardiansyah', aliases: ['afrinnisa'] },
  { fullName: 'Raisyah Nur Aini Gunawan', aliases: ['raisyah'] },
  { fullName: 'Zaira Putri Hanafia', aliases: ['zaira'] },
  { fullName: 'Qeano Aprilio Shaputra', aliases: ['qeano'] },
  { fullName: 'Rizky Abdi Raditya Putra Firmansyah', aliases: ['rizky abdi'] },
  { fullName: 'Azalia Belva Putri Ganjar', aliases: ['azalia'] },
  { fullName: 'Nashrul Amri Asysyauqi', aliases: ['nashrul'] },
];

export const MPK_KOMISI_OPTIONS: string[] = [
  'BPH',
  'Komisi Bidang 1',
  'Komisi Bidang 2',
  'Komisi Bidang 3A',
  'Komisi Bidang 3B',
];

export const MPK_BPH_JABATAN_OPTIONS: string[] = [
  'Ketua Umum MPK',
  'Wakil Ketua Umum MPK',
  'Sekretaris Umum MPK',
  'Sekretaris 1',
  'Bendahara Umum MPK',
  'Bendahara 1',
];

export const MPK_KOMBID_JABATAN_OPTIONS: string[] = [
  'Ketua',
  'Sekretaris',
  'Koordinator',
  'Anggota',
];

export const OSIS_KOMISI_OPTIONS: string[] = [
  'BPH',
  'Sekbid 1',
  'Sekbid 2',
  'Sekbid 3',
  'Sekbid 4',
  'Sekbid 5',
  'Sekbid 6',
  'Sekbid 7',
  'Sekbid 8',
  'Sekbid 9',
  'Sekbid 10',
];

export const OSIS_BPH_JABATAN_OPTIONS: string[] = [
  'Ketua OSIS',
  'Wakil Ketua OSIS 1',
  'Wakil Ketua OSIS 2',
  'Bendahara Umum',
  'Bendahara 1',
  'Bendahara 2',
  'Sekretaris Umum',
  'Sekretaris 1',
  'Sekretaris 2',
];

export const OSIS_SEKBID_JABATAN_OPTIONS: string[] = [
  'Ketua Sekbid',
  'Wakil Ketua Sekbid',
  'Anggota',
];

export interface JabatanGroup {
  label: string;
  options: string[];
}

export const MPK_MEMBER_JABATAN_GROUPS: JabatanGroup[] = [
  { label: 'Umum', options: ['Anggota'] },
  { label: 'BPH MPK', options: MPK_BPH_JABATAN_OPTIONS },
  {
    label: 'Komisi Bidang 1',
    options: MPK_KOMBID_JABATAN_OPTIONS.map((role) => `${role} Kombid 1`),
  },
  {
    label: 'Komisi Bidang 2',
    options: MPK_KOMBID_JABATAN_OPTIONS.map((role) => `${role} Kombid 2`),
  },
  {
    label: 'Komisi Bidang 3A',
    options: MPK_KOMBID_JABATAN_OPTIONS.map((role) => `${role} Kombid 3A`),
  },
  {
    label: 'Komisi Bidang 3B',
    options: MPK_KOMBID_JABATAN_OPTIONS.map((role) => `${role} Kombid 3B`),
  },
];

export const OSIS_MEMBER_JABATAN_GROUPS: JabatanGroup[] = [
  { label: 'Umum', options: ['Anggota'] },
  { label: 'BPH OSIS', options: OSIS_BPH_JABATAN_OPTIONS },
  ...Array.from({ length: 10 }, (_, idx) => {
    const num = idx + 1;
    return {
      label: `Sekbid ${num}`,
      options: [
        `Ketua Sekbid ${num}`,
        `Wakil Ketua Sekbid ${num}`,
        `Anggota Sekbid ${num}`,
      ],
    };
  }),
];

export function getJabatanGroupsForOrg(organisasi: 'OSIS' | 'MPK'): JabatanGroup[] {
  return organisasi === 'MPK' ? MPK_MEMBER_JABATAN_GROUPS : OSIS_MEMBER_JABATAN_GROUPS;
}

export function getFlatJabatanOptionsForOrg(organisasi: 'OSIS' | 'MPK'): string[] {
  return getJabatanGroupsForOrg(organisasi).flatMap((g) => g.options);
}

const BPH_JABATAN_NORMALIZED = new Set([
  'ketua umum mpk',
  'wakil ketua umum mpk',
  'sekretaris umum mpk',
  'sekertaris umum mpk',
  'sekretaris 1',
  'sekertaris 1',
  'bendahara umum mpk',
  'bendahara 1',
  'ketua mpk',
  'sekretaris mpk',
  'sekertaris mpk',
  'bendahara mpk',
]);

const KOMBID_3_JABATAN_NORMALIZED = new Set([
  'ketua',
  'sekretaris',
  'sekertaris',
  'ketua komisi bidang 3',
  'ketua kombid 3',
  'sekretaris kombid 3',
  'sekertaris kombid 3',
  'sekretaris komisi bidang 3',
  'sekertaris komisi bidang 3',
]);

const KOMBID_3A_JABATAN_NORMALIZED = new Set([
  'koordinator',
  'anggota',
  'koordinator komisi bidang 3a',
  'koordinator 3a',
  'koor 3a',
  'koor kombid 3a',
  'anggota 3a',
  'anggota komisi bidang 3a',
  'anggota kombid 3a',
]);

const ADMIN_KOMISI_3A = new Set(['komisi bidang 3a', 'kombid 3a', '3a']);
const ADMIN_KOMISI_BPH = new Set(['bph mpk', 'bph']);

export function normalizeTextKey(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function resolveCanonicalAdminName(rawName: string): string | null {
  const key = normalizeTextKey(rawName);
  if (!key) return null;
  for (const profile of ALLOWED_ADMIN_PROFILES) {
    if (normalizeTextKey(profile.fullName) === key) {
      return profile.fullName;
    }
    if (profile.aliases.some((alias) => normalizeTextKey(alias) === key)) {
      return profile.fullName;
    }
  }
  return null;
}

export function isAuthorizedAdminRole(komisiBidang: string, jabatan: string): boolean {
  const komisiKey = normalizeTextKey(komisiBidang);
  const jabatanKey = normalizeTextKey(jabatan);
  if (BPH_JABATAN_NORMALIZED.has(jabatanKey)) {
    return ADMIN_KOMISI_BPH.has(komisiKey);
  }
  if (KOMBID_3_JABATAN_NORMALIZED.has(jabatanKey) || KOMBID_3A_JABATAN_NORMALIZED.has(jabatanKey)) {
    return ADMIN_KOMISI_3A.has(komisiKey);
  }
  return false;
}

export function checkAdminIdentity(input: {
  nama: string;
  organisasi: string;
  komisiBidang: string;
  jabatan: string;
}): { eligible: boolean; canonicalName: string | null; reason?: string } {
  const canonicalName = resolveCanonicalAdminName(input.nama);
  const orgKey = normalizeTextKey(input.organisasi);

  if (!canonicalName) {
    return {
      eligible: false,
      canonicalName: null,
      reason: 'Nama belum terdaftar dalam daftar 13 admin MPK / Komisi Bidang 3A.',
    };
  }
  if (orgKey !== 'mpk') {
    return {
      eligible: false,
      canonicalName,
      reason: 'Akses admin hanya berlaku untuk organisasi MPK.',
    };
  }
  if (!isAuthorizedAdminRole(input.komisiBidang, input.jabatan)) {
    return {
      eligible: false,
      canonicalName,
      reason: 'Komisi Bidang atau Jabatan tidak termasuk dalam akses admin (BPH MPK / Komisi Bidang 3 / 3A).',
    };
  }
  return { eligible: true, canonicalName };
}

export function formatRecorderIdentity(identity: {
  nama: string;
  jabatan: string;
  komisiBidang?: string;
}): string {
  const base = identity.nama.trim();
  const role = identity.jabatan.trim();
  const full = role ? `${base} (${role})` : base;
  return full.slice(0, LIMITS.DICATAT_OLEH_MAX);
}

