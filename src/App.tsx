import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  History,
  Lock,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminManagementView } from './components/AdminManagementView';
import { AuditLogView } from './components/AuditLogView';
import { ConfirmModal, InactivityLockModal } from './components/ConfirmModal';
import { EditViolationModal } from './components/EditViolationModal';
import { ImportMembersModal } from './components/ImportMembersModal';
import { LoginScreen } from './components/LoginScreen';
import { MemberDetailDrawer } from './components/MemberDetailDrawer';
import { MemberFormModal } from './components/MemberFormModal';
import { MembersSheetView } from './components/MembersSheetView';
import { RecordViolationModal } from './components/RecordViolationModal';
import { RulesView } from './components/RulesView';
import { StatisticsView } from './components/StatisticsView';
import { ViolationHistoryView } from './components/ViolationHistoryView';
import { useInactivityLock } from './hooks/useInactivityLock';
import { getQueryOrgFilter, getScopeLabel } from './lib/access';
import { SUPER_ADMIN_EMAIL } from './lib/constants';
import {
  addAdminEmail,
  addAllowedViewer,
  countMissingRosterMembers,
  createMember,
  createMembersBatch,
  deleteMemberWithViolations,
  deleteViolationAndRestorePoints,
  disableDangerActionPin,
  importAllowedViewersBatch,
  loadOfficialRoster,
  recordViolation,
  removeAdminEmail,
  removeAllowedViewer,
  resetMemberPoints,
  resolveAccessProfile,
  setDangerActionPin,
  setSystemLockStatus,
  subscribeAdminEmails,
  subscribeAllowedViewers,
  subscribeAuditLogs,
  subscribeMembers,
  subscribeSystemStatus,
  subscribeViolations,
  updateMemberInfo,
  updateViolationDetails,
  verifyDangerPinAgainstFirestore,
} from './lib/dataService';
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  type User,
} from './lib/firebase';
import {
  clearStoredIdentity,
  formatIdentitySubtitle,
  formatRecorderFromIdentity,
  loadStoredIdentity,
  saveStoredIdentity,
} from './lib/identity';
import { getInitials } from './lib/points';
import type { ParsedViewerRow } from './lib/security';
import type {
  AccessProfile,
  ActiveTab,
  AdminDivisi,
  AdminEmail,
  AdminWriteAuth,
  AllowedViewer,
  AuditLog,
  KategoriPelanggaran,
  Member,
  MemberFormInput,
  SystemStatus,
  UserIdentity,
  Violation,
  ViolationFormInput,
} from './types';

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

const DEFAULT_SYSTEM_STATUS: SystemStatus = {
  isLocked: false,
  dangerPinEnabled: false,
  updatedBy: SUPER_ADMIN_EMAIL,
  updatedAt: null,
};

function describeGoogleSignInError(code: string): string {
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${window.location.hostname}" belum diizinkan di Firebase. Admin perlu menambahkannya di Firebase Console > Authentication > Settings > Authorized domains.`;
    case 'auth/popup-blocked':
      return 'Jendela pop-up diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Jendela login Google ditutup sebelum selesai. Silakan coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Google belum diaktifkan di Firebase Console > Authentication > Sign-in method.';
    case 'auth/network-request-failed':
      return 'Koneksi ke server Google gagal. Periksa internet Anda lalu coba lagi.';
    default:
      return `Gagal masuk dengan Google${code ? ` (${code})` : ''}. Silakan coba lagi.`;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [accessProfile, setAccessProfile] = useState<AccessProfile | null>(null);
  const [userIdentity, setUserIdentity] = useState<UserIdentity | null>(() => loadStoredIdentity());
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);

  const [members, setMembers] = useState<Member[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [adminEmails, setAdminEmails] = useState<AdminEmail[]>([]);
  const [allowedViewers, setAllowedViewers] = useState<AllowedViewer[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>(DEFAULT_SYSTEM_STATUS);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('rekap');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Modals & drawer states
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);

  const [violationModalState, setViolationModalState] = useState<{
    open: boolean;
    memberId?: string;
    kategori?: KategoriPelanggaran;
    deskripsi?: string;
  }>({ open: false });

  const [editingViolation, setEditingViolation] = useState<Violation | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'primary';
    requirePin?: boolean;
    action: (pin?: string) => Promise<void>;
  } | null>(null);
  const [confirmPinError, setConfirmPinError] = useState<string | null>(null);
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);

  const isAuthorized = Boolean(user && accessProfile?.isAuthorized);
  const isAdmin = Boolean(isAuthorized && accessProfile?.isAdmin);
  const isSuperAdmin = Boolean(isAuthorized && accessProfile?.isSuperAdmin);
  const isLockedForCurrentUser = Boolean(isAdmin && systemStatus.isLocked && !isSuperAdmin);
  const canEdit = isAdmin && !isLockedForCurrentUser;

  const visibleOrgs = useMemo(
    () => accessProfile?.visibleOrgs ?? [],
    [accessProfile],
  );
  const queryOrg = useMemo(() => getQueryOrgFilter(visibleOrgs), [visibleOrgs]);
  const scopeLabel = useMemo(() => getScopeLabel(visibleOrgs), [visibleOrgs]);

  const visibleMembers = useMemo(
    () => members.filter((m) => visibleOrgs.includes(m.organisasi)),
    [members, visibleOrgs],
  );
  const visibleViolations = useMemo(
    () => violations.filter((v) => visibleOrgs.includes(v.organisasi)),
    [violations, visibleOrgs],
  );

  const buildAuthCtx = useCallback(
    (dangerPin?: string): AdminWriteAuth | null => {
      if (!user || !accessProfile || !accessProfile.isAdmin) return null;
      return {
        googleUid: user.uid,
        actorEmail: accessProfile.email,
        actorRole: accessProfile.isSuperAdmin ? 'super_admin' : 'admin',
        dangerPin,
      };
    },
    [user, accessProfile],
  );

  const showToast = useCallback((message: string, type: ToastState['type'] = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Clear local data cleanly on sign-out
  const clearPrivateState = useCallback(() => {
    setMembers([]);
    setViolations([]);
    setAdminEmails([]);
    setAllowedViewers([]);
    setAuditLogs([]);
    setSystemStatus(DEFAULT_SYSTEM_STATUS);
    setSelectedMemberId(null);
    setActiveTab('rekap');
    setDataError(null);
    setConfirmState(null);
    setConfirmPinError(null);
  }, []);

  // Auth & Role resolution listener (strict Google-only zero-trust)
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        if (cancelled) return;
        setUser(null);
        setAccessProfile(null);
        clearPrivateState();
        setAuthReady(true);
        return;
      }

      setAuthReady(false);
      setUser(currentUser);
      const profile = await resolveAccessProfile(currentUser);
      if (cancelled) return;
      setAccessProfile(profile);
      if (!profile?.isAuthorized) {
        clearPrivateState();
      } else {
        setLogoutNotice(null);
        if (!profile.isSuperAdmin) {
          setActiveTab((prev) => (prev === 'admins' || prev === 'audit' ? 'rekap' : prev));
        }
      }
      setAuthReady(true);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [clearPrivateState]);

  // Inactivity auto-lock for admin sessions (15 min timeout, 60s warning)
  const handleInactivityTimeout = useCallback(async () => {
    await signOutUser();
    clearStoredIdentity();
    setUserIdentity(null);
    clearPrivateState();
    setLogoutNotice(
      'Sesi admin dikunci dan dikeluarkan otomatis karena tidak ada aktivitas selama 15 menit.',
    );
  }, [clearPrivateState]);

  const inactivity = useInactivityLock({
    enabled: isAdmin,
    onTimeout: () => {
      void handleInactivityTimeout();
    },
  });

  // Org-scoped real-time subscriptions (strictly gated on authorized Google account)
  useEffect(() => {
    if (!isAuthorized || visibleOrgs.length === 0) {
      setMembers([]);
      setViolations([]);
      setIsLoadingData(false);
      return;
    }

    setIsLoadingData(true);
    setDataError(null);

    let membersLoaded = false;
    let violationsLoaded = false;
    const finishIfReady = () => {
      if (membersLoaded && violationsLoaded) setIsLoadingData(false);
    };

    const unsubMembers = subscribeMembers(
      queryOrg,
      (items) => {
        setMembers(items);
        membersLoaded = true;
        finishIfReady();
      },
      (err) => {
        setDataError(err.message);
        setIsLoadingData(false);
      },
    );

    const unsubViolations = subscribeViolations(
      queryOrg,
      (items) => {
        setViolations(items);
        violationsLoaded = true;
        finishIfReady();
      },
      (err) => {
        setDataError(err.message);
        setIsLoadingData(false);
      },
    );

    return () => {
      unsubMembers();
      unsubViolations();
    };
  }, [isAuthorized, queryOrg, visibleOrgs.length]);

  // System status subscription (admins & super admin only)
  useEffect(() => {
    if (!isAdmin) {
      setSystemStatus(DEFAULT_SYSTEM_STATUS);
      return;
    }
    const unsub = subscribeSystemStatus(
      (status) => setSystemStatus(status),
      (err) => console.error('System status error:', err),
    );
    return () => unsub();
  }, [isAdmin]);

  // Super Admin subscriptions (admins list, viewers allowlist, audit logs)
  useEffect(() => {
    if (!isSuperAdmin) {
      setAdminEmails([]);
      setAllowedViewers([]);
      setAuditLogs([]);
      return;
    }

    const unsubAdmins = subscribeAdminEmails(
      (items) => setAdminEmails(items),
      (err) => showToast(err.message, 'error'),
    );

    const unsubViewers = subscribeAllowedViewers(
      (items) => setAllowedViewers(items),
      (err) => showToast(err.message, 'error'),
    );

    setIsLoadingAudit(true);
    const unsubLogs = subscribeAuditLogs(
      (items) => {
        setAuditLogs(items);
        setIsLoadingAudit(false);
      },
      (err) => {
        showToast(err.message, 'error');
        setIsLoadingAudit(false);
      },
    );

    return () => {
      unsubAdmins();
      unsubViewers();
      unsubLogs();
    };
  }, [isSuperAdmin, showToast]);

  const selectedMember = useMemo(
    () => visibleMembers.find((m) => m.id === selectedMemberId) ?? null,
    [visibleMembers, selectedMemberId],
  );

  const missingRosterCount = useMemo(
    () => countMissingRosterMembers(members),
    [members],
  );

  const sidebarCounts = useMemo(
    () => ({
      osis: visibleMembers.filter((m) => m.organisasi === 'OSIS').length,
      mpk: visibleMembers.filter((m) => m.organisasi === 'MPK').length,
      hitam: visibleMembers.filter((m) => m.statusWarning === 'Hitam').length,
      merah: visibleMembers.filter((m) => m.statusWarning === 'Merah').length,
      kuning: visibleMembers.filter((m) => m.statusWarning === 'Kuning').length,
    }),
    [visibleMembers],
  );

  const handleGoogleSignIn = async (identity: UserIdentity) => {
    setAuthError(null);
    setLogoutNotice(null);
    setUserIdentity(identity);
    saveStoredIdentity(identity);
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      const code = (error as { code?: string } | null)?.code ?? '';
      console.error('Google sign-in failed:', code || error);
      setAuthError(describeGoogleSignInError(code));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningIn(true);
    try {
      await signOutUser();
      clearStoredIdentity();
      setUserIdentity(null);
      clearPrivateState();
      setAuthError(null);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSaveMember = async (input: MemberFormInput) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit) return;
    if (editingMember) {
      await updateMemberInfo(authCtx, editingMember.id, input);
      showToast(`Data ${input.nama} berhasil diperbarui.`);
    } else {
      await createMember(authCtx, input);
      showToast(`${input.nama} ditambahkan dengan modal 100 poin.`);
    }
  };

  const handleUpdateMemberJabatan = async (member: Member, nextJabatan: string) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit) return;
    try {
      await updateMemberInfo(authCtx, member.id, {
        nama: member.nama,
        organisasi: member.organisasi,
        jabatan: nextJabatan,
        kelas: member.kelas,
        periode: member.periode,
      });
      showToast(`Jabatan ${member.nama} diubah menjadi ${nextJabatan}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui jabatan.', 'error');
    }
  };

  const handleImportMembers = async (rows: MemberFormInput[]): Promise<number> => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit) return 0;
    const count = await createMembersBatch(authCtx, rows);
    showToast(`${count} anggota berhasil diimpor dengan modal 100 poin.`);
    return count;
  };

  const handleLoadOfficialRoster = async () => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit) return;
    setIsLoadingRoster(true);
    try {
      const { added, skipped } = await loadOfficialRoster(authCtx, members);
      if (added === 0) {
        showToast(`Semua ${skipped} anggota OSIS & MPK sudah ada di daftar.`);
      } else if (skipped > 0) {
        showToast(`${added} anggota ditambahkan (${skipped} sudah ada sebelumnya).`);
      } else {
        showToast(`${added} anggota (30 MPK & 35 OSIS) berhasil dimuat dengan modal 100 poin.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat daftar anggota.', 'error');
    } finally {
      setIsLoadingRoster(false);
    }
  };

  const handleRecordViolation = async (member: Member, input: ViolationFormInput) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit || !accessProfile) return;
    const recorder = formatRecorderFromIdentity(
      userIdentity,
      accessProfile.nama,
      accessProfile.displayRoleLabel,
    );
    await recordViolation(authCtx, recorder, member, input);
    showToast(`Pelanggaran ${input.kategori} dicatat untuk ${member.nama}.`);
  };

  const handleEditViolation = async (
    violationId: string,
    data: { tanggal: string; deskripsi: string; catatan: string },
  ) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !canEdit) return;
    const target = violations.find((v) => v.id === violationId);
    await updateViolationDetails(authCtx, violationId, target?.memberNama || 'Pelanggaran', data);
    showToast('Keterangan pelanggaran berhasil diperbarui.');
  };

  const needsDangerPin = !isSuperAdmin && systemStatus.dangerPinEnabled;

  const requestDeleteViolation = (violation: Violation) => {
    if (!canEdit) return;
    const targetMember = members.find((m) => m.id === violation.memberId);
    setConfirmPinError(null);
    setConfirmState({
      open: true,
      title: isSuperAdmin ? 'Hapus Catatan Pelanggaran?' : 'Arsipkan Catatan Pelanggaran?',
      description: `${isSuperAdmin ? 'Hapus permanen' : 'Arsipkan'} pelanggaran "${violation.deskripsi}" milik ${violation.memberNama}? Poin sebesar +${violation.poinMinus} akan otomatis dikembalikan.`,
      confirmLabel: isSuperAdmin ? 'Hapus & Pulihkan Poin' : 'Arsipkan & Pulihkan',
      variant: 'danger',
      requirePin: needsDangerPin,
      action: async (pin) => {
        const authCtx = buildAuthCtx(pin);
        if (!authCtx) return;
        await deleteViolationAndRestorePoints(authCtx, violation, targetMember);
        showToast(
          `${isSuperAdmin ? 'Pelanggaran dihapus' : 'Pelanggaran diarsipkan'}, +${violation.poinMinus} poin dikembalikan.`,
        );
      },
    });
  };

  const requestDeleteMember = (member: Member) => {
    if (!canEdit) return;
    setConfirmPinError(null);
    setConfirmState({
      open: true,
      title: isSuperAdmin ? `Hapus Anggota "${member.nama}"?` : `Arsipkan Anggota "${member.nama}"?`,
      description: `Seluruh data anggota ini beserta ${member.jumlahPelanggaran} catatan pelanggarannya akan ${isSuperAdmin ? 'dihapus permanen' : 'diarsipkan'} dari rekap aktif.`,
      confirmLabel: isSuperAdmin ? 'Hapus Anggota' : 'Arsipkan Anggota',
      variant: 'danger',
      requirePin: needsDangerPin,
      action: async (pin) => {
        const authCtx = buildAuthCtx(pin);
        if (!authCtx) return;
        await deleteMemberWithViolations(authCtx, member.id, member.nama);
        if (selectedMemberId === member.id) setSelectedMemberId(null);
        showToast(`Anggota ${member.nama} telah ${isSuperAdmin ? 'dihapus' : 'diarsipkan'}.`);
      },
    });
  };

  const requestResetMember = (member: Member) => {
    if (!canEdit) return;
    setConfirmPinError(null);
    setConfirmState({
      open: true,
      title: `Reset Poin ${member.nama}?`,
      description: `Poin ${member.nama} akan dikembalikan menjadi 100 (Status Aman) dan ${member.jumlahPelanggaran} catatan pelanggaran sebelumnya akan ${isSuperAdmin ? 'dihapus' : 'diarsipkan'}.`,
      confirmLabel: 'Reset ke 100 Poin',
      variant: 'primary',
      requirePin: needsDangerPin,
      action: async (pin) => {
        const authCtx = buildAuthCtx(pin);
        if (!authCtx) return;
        await resetMemberPoints(authCtx, member);
        showToast(`Poin ${member.nama} telah direset ke 100.`);
      },
    });
  };

  const executeConfirm = async (pin?: string) => {
    if (!confirmState) return;
    setConfirmPinError(null);
    setIsConfirmProcessing(true);
    try {
      if (confirmState.requirePin) {
        const verdict = await verifyDangerPinAgainstFirestore(pin || '');
        if (verdict !== 'valid') {
          setConfirmPinError('PIN keamanan salah. Periksa kembali PIN dari Admin Utama.');
          setIsConfirmProcessing(false);
          return;
        }
      }
      await confirmState.action(pin);
      setConfirmState(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operasi gagal diproses.';
      if (confirmState.requirePin) {
        setConfirmPinError(msg);
      } else {
        showToast(msg, 'error');
      }
    } finally {
      setIsConfirmProcessing(false);
    }
  };

  // Super Admin Access Management Handlers
  const handleAddAdmin = async (email: string, divisi: AdminDivisi, label: string) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return;
    await addAdminEmail(authCtx, email, divisi, label);
    showToast(`Email ${email} diangkat menjadi Admin ${divisi}.`);
  };

  const requestRemoveAdmin = (email: string) => {
    if (!isSuperAdmin) return;
    setConfirmPinError(null);
    setConfirmState({
      open: true,
      title: 'Cabut Akses Admin?',
      description: `Akun ${email} tidak lagi bisa mengubah data anggota atau mencatat pelanggaran setelah akses dicabut.`,
      confirmLabel: 'Cabut Akses',
      variant: 'danger',
      action: async () => {
        const authCtx = buildAuthCtx();
        if (!authCtx) return;
        await removeAdminEmail(authCtx, email);
        showToast(`Akses admin untuk ${email} telah dicabut.`);
      },
    });
  };

  const handleAddViewer = async (row: ParsedViewerRow) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return;
    await addAllowedViewer(authCtx, row);
    showToast(`Akses lihat ditambahkan untuk ${row.nama}.`);
  };

  const handleImportViewers = async (rows: ParsedViewerRow[]): Promise<number> => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return 0;
    const count = await importAllowedViewersBatch(authCtx, rows);
    showToast(`${count} email Mode Lihat berhasil diimpor.`);
    return count;
  };

  const requestRemoveViewer = (email: string) => {
    if (!isSuperAdmin) return;
    setConfirmPinError(null);
    setConfirmState({
      open: true,
      title: 'Hapus Akses Lihat?',
      description: `Akun ${email} tidak lagi dapat masuk ke aplikasi setelah dihapus dari daftar izin.`,
      confirmLabel: 'Hapus Akses',
      variant: 'danger',
      action: async () => {
        const authCtx = buildAuthCtx();
        if (!authCtx) return;
        await removeAllowedViewer(authCtx, email);
        showToast(`Akses lihat untuk ${email} telah dihapus.`);
      },
    });
  };

  const handleToggleSystemLock = async (isLocked: boolean, reason: string) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return;
    await setSystemLockStatus(authCtx, isLocked, reason, systemStatus.dangerPinEnabled);
    showToast(isLocked ? 'Mode kunci darurat diaktifkan.' : 'Mode kunci darurat dinonaktifkan.');
  };

  const handleSaveDangerPin = async (rawPin: string) => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return;
    await setDangerActionPin(authCtx, rawPin, systemStatus);
    showToast('PIN aksi sensitif berhasil disimpan dan diaktifkan.');
  };

  const handleDisableDangerPin = async () => {
    const authCtx = buildAuthCtx();
    if (!authCtx || !isSuperAdmin) return;
    await disableDangerActionPin(authCtx, systemStatus);
    showToast('PIN aksi sensitif telah dinonaktifkan.', 'info');
  };

  // Loading gate before first auth resolution
  if (!authReady) {
    return (
      <div className="min-h-screen bg-cream-50 flex flex-col items-center justify-center px-4">
        <div className="w-9 h-9 rounded-full border-2 border-cream-200 border-t-burgundy-700 animate-spin" />
        <p className="mt-3 text-xs font-medium text-cream-600">Memverifikasi sesi akun Google...</p>
      </div>
    );
  }

  // Strict Zero-Trust Gate: Unauthenticated or unregistered Google email
  if (!user || !accessProfile || !accessProfile.isAuthorized) {
    return (
      <LoginScreen
        initialIdentity={userIdentity}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={user ? handleSignOut : undefined}
        isAuthBusy={isSigningIn}
        authError={authError}
        unauthorizedEmail={user && accessProfile && !accessProfile.isAuthorized ? accessProfile.email : null}
        logoutNotice={logoutNotice}
      />
    );
  }

  const sidebarDisplayName = userIdentity?.nama || accessProfile.nama;
  const sidebarIdentitySubtitle = userIdentity ? formatIdentitySubtitle(userIdentity) : '';

  const navItems: { id: ActiveTab; label: string; icon: typeof FileSpreadsheet; count?: number }[] = [
    { id: 'rekap', label: 'Rekap Poin', icon: FileSpreadsheet, count: visibleMembers.length },
    { id: 'riwayat', label: 'Riwayat Pelanggaran', icon: History, count: visibleViolations.length },
    { id: 'statistik', label: 'Statistik', icon: BarChart3 },
    { id: 'aturan', label: 'Aturan Poin', icon: BookOpen },
    ...(isSuperAdmin
      ? [
          {
            id: 'admins' as const,
            label: 'Kelola Akses',
            icon: Users,
            count: adminEmails.length + 1,
          },
          {
            id: 'audit' as const,
            label: 'Log Aktivitas',
            icon: ClipboardList,
            count: auditLogs.length,
          },
        ]
      : []),
  ];

  const pageTitle =
    activeTab === 'rekap'
      ? 'Rekap Poin Anggota'
      : activeTab === 'riwayat'
        ? 'Riwayat Pelanggaran'
        : activeTab === 'statistik'
          ? 'Statistik Pelanggaran'
          : activeTab === 'aturan'
            ? 'Aturan Poin & Warning'
            : activeTab === 'audit'
              ? 'Log Aktivitas Admin'
              : 'Kelola Akses & Keamanan';

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-cream-200">
      <div className="h-16 px-5 border-b border-cream-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-burgundy-700 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-burgundy-900 truncate">
            Poin OSIS & MPK
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-cream-500 hover:text-burgundy-800"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap ${
                active
                  ? 'bg-burgundy-700 text-white'
                  : 'text-cream-700 hover:bg-burgundy-50 hover:text-burgundy-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono tabular-nums text-xs ${
                    active ? 'text-burgundy-100' : 'text-cream-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}

        {/* Organization Breakdown */}
        <div className="pt-5 mt-5 border-t border-cream-200 px-2 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-cream-500">
            <span>Ringkasan</span>
            {visibleOrgs.length === 1 && (
              <span className="text-[11px] font-semibold text-burgundy-700">{scopeLabel}</span>
            )}
          </div>
          {visibleOrgs.includes('OSIS') && (
            <div className="flex justify-between text-xs text-cream-700">
              <span>Anggota OSIS</span>
              <span className="font-mono tabular-nums font-semibold">{sidebarCounts.osis}</span>
            </div>
          )}
          {visibleOrgs.includes('MPK') && (
            <div className="flex justify-between text-xs text-cream-700">
              <span>Anggota MPK</span>
              <span className="font-mono tabular-nums font-semibold">{sidebarCounts.mpk}</span>
            </div>
          )}
          <div className="pt-2 border-t border-cream-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-amber-800">
              <span>Warning Kuning</span>
              <span className="font-mono tabular-nums font-semibold">{sidebarCounts.kuning}</span>
            </div>
            <div className="flex justify-between text-red-700">
              <span>Warning Merah</span>
              <span className="font-mono tabular-nums font-semibold">{sidebarCounts.merah}</span>
            </div>
            <div className="flex justify-between text-slate-900">
              <span>Warning Hitam</span>
              <span className="font-mono tabular-nums font-semibold">{sidebarCounts.hitam}</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-cream-200 space-y-2">
        <div className="flex items-start gap-2.5 px-2 py-1">
          <div className="w-8 h-8 rounded-lg bg-burgundy-700 text-white text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
            {getInitials(sidebarDisplayName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-cream-900 truncate">
              {sidebarDisplayName}
            </div>
            <div className="text-[11px] text-cream-500 leading-snug break-words">
              {accessProfile.displayRoleLabel}
              {sidebarIdentitySubtitle ? ` · ${sidebarIdentitySubtitle}` : ''}
            </div>
            <div className="text-[10px] font-mono text-cream-400 truncate mt-0.5">
              {accessProfile.email}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={isSigningIn}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cream-700 bg-cream-100 hover:bg-burgundy-50 hover:text-burgundy-900 rounded-lg transition-colors duration-150"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[82vw] h-full">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-burgundy-950/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup navigasi"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="h-16 bg-white border-b border-cream-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-cream-600 hover:text-burgundy-800 hover:bg-burgundy-50 rounded-lg transition-colors duration-150"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-cream-500 whitespace-nowrap">
                {visibleOrgs.length === 1 ? visibleOrgs[0] : 'OSIS & MPK'}
              </span>
              <span className="hidden sm:inline text-cream-300">/</span>
              <h1 className="font-semibold text-cream-900 truncate">{pageTitle}</h1>
              <span className="hidden md:inline text-cream-300">·</span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-cream-600 whitespace-nowrap shrink-0">
                {canEdit ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : isLockedForCurrentUser ? (
                  <Lock className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-cream-500" aria-hidden="true" />
                )}
                {accessProfile.displayRoleLabel}
                {visibleOrgs.length === 1 ? ` · ${scopeLabel}` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  if (members.length === 0) {
                    setEditingMember(null);
                    setMemberModalOpen(true);
                    return;
                  }
                  setViolationModalState({ open: true });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-burgundy-700 text-white rounded-lg hover:bg-burgundy-800 transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Pelanggaran
              </button>
            )}
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {isLockedForCurrentUser && (
            <div className="mb-4 px-4 py-3 text-xs text-red-900 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Mode Kunci Darurat Sedang Aktif</div>
                <p className="mt-0.5 text-red-800">
                  Admin Utama sementara mengunci perubahan data.
                  {systemStatus.reason ? ` Alasan: ${systemStatus.reason}` : ''}
                </p>
              </div>
            </div>
          )}

          {dataError && (
            <div className="mb-4 px-4 py-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
              <span>Gagal memuat data dari server. Pastikan koneksi stabil dan hak akses aktif.</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="font-semibold underline shrink-0"
              >
                Muat ulang
              </button>
            </div>
          )}

          {toast && (
            <div
              role="status"
              className={`mb-4 px-4 py-2.5 text-xs font-medium rounded-xl border flex items-center justify-between gap-4 ${
                toast.type === 'error'
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : toast.type === 'info'
                    ? 'bg-burgundy-50 text-burgundy-900 border-burgundy-200'
                    : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="opacity-70 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'rekap' && (
            <MembersSheetView
              members={visibleMembers}
              visibleOrgs={visibleOrgs}
              isLoading={isLoadingData}
              canEdit={canEdit}
              missingRosterCount={missingRosterCount}
              onAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onImportMembers={() => setImportModalOpen(true)}
              onLoadOfficialRoster={handleLoadOfficialRoster}
              isLoadingRoster={isLoadingRoster}
              onSelectMember={(member) => setSelectedMemberId(member.id)}
              onQuickViolation={(member) =>
                setViolationModalState({ open: true, memberId: member.id })
              }
              onUpdateMemberJabatan={handleUpdateMemberJabatan}
            />
          )}

          {activeTab === 'riwayat' && (
            <ViolationHistoryView
              violations={visibleViolations}
              visibleOrgs={visibleOrgs}
              isLoading={isLoadingData}
              canEdit={canEdit}
              hasMembers={visibleMembers.length > 0}
              onAddViolation={() => setViolationModalState({ open: true })}
              onEditViolation={(v) => setEditingViolation(v)}
              onDeleteViolation={requestDeleteViolation}
            />
          )}

          {activeTab === 'statistik' && (
            <StatisticsView
              members={visibleMembers}
              violations={visibleViolations}
              visibleOrgs={visibleOrgs}
              isLoading={isLoadingData}
              canEdit={canEdit}
              hasMembers={visibleMembers.length > 0}
              onAddViolation={() => setViolationModalState({ open: true })}
            />
          )}

          {activeTab === 'aturan' && (
            <RulesView
              canEdit={canEdit}
              hasMembers={members.length > 0}
              onUsePreset={(kategori, deskripsi) =>
                setViolationModalState({ open: true, kategori, deskripsi })
              }
            />
          )}

          {activeTab === 'admins' && isSuperAdmin && (
            <AdminManagementView
              adminEmails={adminEmails}
              allowedViewers={allowedViewers}
              systemStatus={systemStatus}
              onAddAdmin={handleAddAdmin}
              onRemoveAdmin={requestRemoveAdmin}
              onAddViewer={handleAddViewer}
              onImportViewers={handleImportViewers}
              onRemoveViewer={requestRemoveViewer}
              onToggleSystemLock={handleToggleSystemLock}
              onSaveDangerPin={handleSaveDangerPin}
              onDisableDangerPin={handleDisableDangerPin}
            />
          )}

          {activeTab === 'audit' && isSuperAdmin && (
            <AuditLogView logs={auditLogs} isLoading={isLoadingAudit} />
          )}
        </main>
      </div>

      {/* Member Detail Slide-Over Drawer */}
      <MemberDetailDrawer
        member={selectedMember}
        violations={visibleViolations}
        canEdit={canEdit}
        onClose={() => setSelectedMemberId(null)}
        onAddViolation={(member) =>
          setViolationModalState({ open: true, memberId: member.id })
        }
        onEditMember={(member) => {
          setEditingMember(member);
          setMemberModalOpen(true);
        }}
        onResetMember={requestResetMember}
        onDeleteMember={requestDeleteMember}
        onEditViolation={(v) => setEditingViolation(v)}
        onDeleteViolation={requestDeleteViolation}
      />

      {/* Admin-only Modals */}
      {canEdit && (
        <>
          <MemberFormModal
            open={memberModalOpen}
            editingMember={editingMember}
            onClose={() => {
              setMemberModalOpen(false);
              setEditingMember(null);
            }}
            onSubmit={handleSaveMember}
          />

          <ImportMembersModal
            open={importModalOpen}
            onClose={() => setImportModalOpen(false)}
            onImport={handleImportMembers}
          />

          <RecordViolationModal
            open={violationModalState.open}
            members={members}
            initialMemberId={violationModalState.memberId}
            initialKategori={violationModalState.kategori}
            initialDeskripsi={violationModalState.deskripsi}
            onClose={() => setViolationModalState({ open: false })}
            onSubmit={handleRecordViolation}
          />

          <EditViolationModal
            violation={editingViolation}
            onClose={() => setEditingViolation(null)}
            onSubmit={handleEditViolation}
          />
        </>
      )}

      {/* Inactivity Auto-Lock Warning Modal (admins) */}
      <InactivityLockModal
        open={isAdmin && inactivity.showWarning}
        remainingMs={inactivity.remainingMs}
        onStaySignedIn={inactivity.staySignedIn}
        onSignOut={() => void handleSignOut()}
      />

      {/* Confirm Action Modal (with optional Danger PIN prompt) */}
      <ConfirmModal
        open={Boolean(confirmState?.open)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Konfirmasi'}
        variant={confirmState?.variant ?? 'danger'}
        requirePin={confirmState?.requirePin}
        pinError={confirmPinError}
        isProcessing={isConfirmProcessing}
        onConfirm={(pin) => void executeConfirm(pin)}
        onCancel={() => {
          if (!isConfirmProcessing) {
            setConfirmState(null);
            setConfirmPinError(null);
          }
        }}
      />
    </div>
  );
}
