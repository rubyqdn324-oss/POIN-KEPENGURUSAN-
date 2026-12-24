import type { Timestamp } from 'firebase/firestore';

export type Organisasi = 'OSIS' | 'MPK';

export type KategoriPelanggaran = 'Ringan' | 'Sedang' | 'Berat' | 'Sangat Berat';

export type StatusWarning = 'Aman' | 'Kuning' | 'Merah' | 'Hitam';

export type PoinMinus = 4 | 8 | 12 | 24;

export type UserRole = 'unauthorized' | 'viewer' | 'admin' | 'super_admin';

export type AdminDivisi = 'BPH' | '3A';

export type ViewerDivisi = 'BPH' | '3A' | 'Umum';

export interface UserIdentity {
  nama: string;
  organisasi: Organisasi;
  komisiBidang: string;
  jabatan: string;
}

export interface AccessProfile {
  role: UserRole;
  email: string;
  nama: string;
  organisasi: Organisasi | null;
  divisi: ViewerDivisi | null;
  visibleOrgs: Organisasi[];
  isAuthorized: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  displayRoleLabel: string;
}

export interface AdminWriteAuth {
  googleUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'super_admin';
  dangerPin?: string;
}

export interface AdminEmail {
  id: string; // normalized lowercase email
  email: string;
  divisi: AdminDivisi;
  label?: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export interface AllowedViewer {
  id: string; // normalized lowercase email
  email: string;
  nama: string;
  organisasi: Organisasi;
  divisi: ViewerDivisi;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export interface SystemStatus {
  isLocked: boolean;
  reason?: string;
  dangerPinEnabled: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export type AuditAction =
  | 'member_create'
  | 'member_update'
  | 'member_archive'
  | 'member_delete'
  | 'member_reset'
  | 'member_import'
  | 'violation_create'
  | 'violation_update'
  | 'violation_archive'
  | 'violation_delete'
  | 'admin_add'
  | 'admin_remove'
  | 'viewer_add'
  | 'viewer_import'
  | 'viewer_remove'
  | 'system_lock_toggle'
  | 'pin_update'
  | 'pin_disable';

export type AuditTargetType = 'member' | 'violation' | 'admin' | 'viewer' | 'security';

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: 'admin' | 'super_admin';
  action: AuditAction;
  targetType: AuditTargetType;
  targetLabel: string;
  summary: string;
  createdAt?: Timestamp | null;
}

export interface Member {
  id: string;
  ownerId: string;
  nama: string;
  organisasi: Organisasi;
  jabatan: string;
  kelas: string;
  periode: string;
  poinAwal: number;
  totalPotongan: number;
  sisaPoin: number;
  jumlahPelanggaran: number;
  statusWarning: StatusWarning;
  archived?: boolean;
  lastProofId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Violation {
  id: string;
  ownerId: string;
  memberId: string;
  memberNama: string;
  organisasi: Organisasi;
  kelas: string;
  periode: string;
  tanggal: string; // YYYY-MM-DD
  kategori: KategoriPelanggaran;
  poinMinus: PoinMinus;
  deskripsi: string;
  catatan?: string;
  dicatatOleh: string;
  archived?: boolean;
  lastProofId?: string;
  createdAt?: Timestamp | null;
}

export interface MemberFormInput {
  nama: string;
  organisasi: Organisasi;
  jabatan: string;
  kelas: string;
  periode: string;
}

export interface ViolationFormInput {
  memberId: string;
  tanggal: string;
  kategori: KategoriPelanggaran;
  deskripsi: string;
  catatan: string;
}

export interface CategoryConfig {
  kategori: KategoriPelanggaran;
  poinMinus: PoinMinus;
  label: string;
  contoh: string[];
  textClass: string;
  bgClass: string;
  borderClass: string;
}

export interface PresetViolation {
  kategori: KategoriPelanggaran;
  deskripsi: string;
}

export type ActiveTab = 'rekap' | 'riwayat' | 'statistik' | 'aturan' | 'admins' | 'audit';

export type MemberSortField = 'nama' | 'organisasi' | 'kelas' | 'sisaPoin' | 'totalPotongan' | 'jumlahPelanggaran';
export type SortDirection = 'asc' | 'desc';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
