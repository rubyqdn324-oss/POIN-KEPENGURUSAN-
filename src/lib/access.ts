import type {
  AccessProfile,
  AdminDivisi,
  Organisasi,
  UserRole,
  ViewerDivisi,
} from '../types';
import { SUPER_ADMIN_EMAIL } from './constants';

export function isFullViewViewer(organisasi: Organisasi, divisi: ViewerDivisi): boolean {
  return organisasi === 'MPK' && (divisi === 'BPH' || divisi === '3A');
}

export function getVisibleOrganisations(input: {
  userRole: UserRole;
  organisasi?: Organisasi | null;
  divisi?: ViewerDivisi | null;
}): Organisasi[] {
  if (input.userRole === 'super_admin' || input.userRole === 'admin') {
    return ['OSIS', 'MPK'];
  }
  if (input.userRole === 'viewer' && input.organisasi && input.divisi) {
    if (isFullViewViewer(input.organisasi, input.divisi)) {
      return ['OSIS', 'MPK'];
    }
    return [input.organisasi];
  }
  return [];
}

export function getQueryOrgFilter(visibleOrgs: Organisasi[]): Organisasi | null {
  return visibleOrgs.length === 1 ? visibleOrgs[0] : null;
}

export function getScopeLabel(visibleOrgs: Organisasi[]): string {
  if (visibleOrgs.length === 2) return 'OSIS & MPK';
  if (visibleOrgs.length === 1) return `Khusus ${visibleOrgs[0]}`;
  return 'Tidak Ada Akses';
}

export function buildAccessProfile(input: {
  email: string;
  displayName?: string | null;
  adminRecord?: { divisi: AdminDivisi; label?: string } | null;
  viewerRecord?: { nama: string; organisasi: Organisasi; divisi: ViewerDivisi } | null;
}): AccessProfile {
  const emailLower = input.email.trim().toLowerCase();
  const fallbackName = input.displayName?.trim() || emailLower.split('@')[0] || 'Pengguna';

  if (emailLower === SUPER_ADMIN_EMAIL.toLowerCase()) {
    return {
      role: 'super_admin',
      email: emailLower,
      nama: input.displayName?.trim() || 'Admin Utama',
      organisasi: 'MPK',
      divisi: 'BPH',
      visibleOrgs: ['OSIS', 'MPK'],
      isAuthorized: true,
      isAdmin: true,
      isSuperAdmin: true,
      displayRoleLabel: 'Admin Utama',
    };
  }

  if (input.adminRecord) {
    return {
      role: 'admin',
      email: emailLower,
      nama: input.adminRecord.label?.trim() || fallbackName,
      organisasi: 'MPK',
      divisi: input.adminRecord.divisi,
      visibleOrgs: ['OSIS', 'MPK'],
      isAuthorized: true,
      isAdmin: true,
      isSuperAdmin: false,
      displayRoleLabel: `Admin ${input.adminRecord.divisi}`,
    };
  }

  if (input.viewerRecord) {
    const visibleOrgs = getVisibleOrganisations({
      userRole: 'viewer',
      organisasi: input.viewerRecord.organisasi,
      divisi: input.viewerRecord.divisi,
    });
    const divLabel = input.viewerRecord.divisi === 'Umum' ? '' : ` ${input.viewerRecord.divisi}`;
    return {
      role: 'viewer',
      email: emailLower,
      nama: input.viewerRecord.nama.trim() || fallbackName,
      organisasi: input.viewerRecord.organisasi,
      divisi: input.viewerRecord.divisi,
      visibleOrgs,
      isAuthorized: true,
      isAdmin: false,
      isSuperAdmin: false,
      displayRoleLabel: `${input.viewerRecord.organisasi}${divLabel}`,
    };
  }

  return {
    role: 'unauthorized',
    email: emailLower,
    nama: fallbackName,
    organisasi: null,
    divisi: null,
    visibleOrgs: [],
    isAuthorized: false,
    isAdmin: false,
    isSuperAdmin: false,
    displayRoleLabel: 'Belum Terdaftar',
  };
}
