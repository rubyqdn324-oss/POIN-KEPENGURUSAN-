import {
  collection,
  doc,
  query,
  where,
  limit,
  orderBy,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  getDoc,
  getDocs,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, type User } from './firebase';
import {
  DEFAULT_PERIODE,
  LIMITS,
  OFFICIAL_ROSTER,
  PATTERNS,
  POIN_AWAL_DEFAULT,
  SUPER_ADMIN_EMAIL,
} from './constants';
import { calculateSisaPoin, getPoinMinus, getTodayIso, getWarningStatus } from './points';
import { buildAccessProfile } from './access';
import { normalizeDangerPin, validateDangerPin, type ParsedViewerRow } from './security';
import {
  OperationType,
  type AccessProfile,
  type AdminDivisi,
  type AdminEmail,
  type AdminWriteAuth,
  type AllowedViewer,
  type AuditAction,
  type AuditLog,
  type AuditTargetType,
  type Member,
  type MemberFormInput,
  type Organisasi,
  type SystemStatus,
  type ViewerDivisi,
  type Violation,
  type ViolationFormInput,
} from '../types';

const MEMBERS_COLLECTION = 'members';
const VIOLATIONS_COLLECTION = 'violations';
const ADMIN_EMAILS_COLLECTION = 'adminEmails';
const ALLOWED_VIEWERS_COLLECTION = 'allowedViewers';
const SECURITY_CONFIG_COLLECTION = 'securityConfig';
const SYSTEM_STATUS_DOC_ID = 'systemStatus';
const DANGER_PIN_DOC_ID = 'dangerActionPin';
const DANGER_PROOFS_COLLECTION = 'dangerProofs';
const AUDIT_LOGS_COLLECTION = 'auditLogs';

async function hashSha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function attachDangerProofIfProvided(batch: WriteBatch, authCtx: AdminWriteAuth): string | null {
  if (authCtx.actorRole === 'super_admin') return null;
  const rawPin = authCtx.dangerPin;
  if (!rawPin) return null;
  const normalized = normalizeDangerPin(rawPin);
  if (!validateDangerPin(normalized).valid) {
    throw new Error('Format PIN keamanan tidak valid.');
  }
  const proofRef = doc(collection(db, DANGER_PROOFS_COLLECTION));
  batch.set(proofRef, {
    proof: normalized,
    createdAt: serverTimestamp(),
  });
  return proofRef.id;
}

function appendAuditToBatch(
  batch: WriteBatch,
  authCtx: AdminWriteAuth,
  entry: {
    action: AuditAction;
    targetType: AuditTargetType;
    targetLabel: string;
    summary: string;
  },
): void {
  const logRef = doc(collection(db, AUDIT_LOGS_COLLECTION));
  batch.set(logRef, {
    actorEmail: authCtx.actorEmail.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX),
    actorRole: authCtx.actorRole,
    action: entry.action,
    targetType: entry.targetType,
    targetLabel: entry.targetLabel.trim().slice(0, LIMITS.AUDIT_TARGET_MAX) || '-',
    summary: entry.summary.trim().slice(0, LIMITS.AUDIT_SUMMARY_MAX) || '-',
    createdAt: serverTimestamp(),
  });
}

function sanitizeMemberInput(input: MemberFormInput): MemberFormInput {
  const nama = input.nama.trim().slice(0, LIMITS.NAMA_MAX);
  const jabatan = input.jabatan.trim().slice(0, LIMITS.JABATAN_MAX) || 'Anggota';
  const kelas = input.kelas.trim().slice(0, LIMITS.KELAS_MAX) || '-';
  const rawPeriode = input.periode.trim().slice(0, LIMITS.PERIODE_MAX);
  const periode =
    PATTERNS.PERIODE.test(rawPeriode) && rawPeriode.length >= LIMITS.PERIODE_MIN
      ? rawPeriode
      : DEFAULT_PERIODE;

  if (nama.length < LIMITS.NAMA_MIN) {
    throw new Error('Nama anggota wajib diisi.');
  }

  return {
    nama,
    organisasi: input.organisasi === 'MPK' ? 'MPK' : 'OSIS',
    jabatan,
    kelas,
    periode,
  };
}

export async function resolveAccessProfile(user: User | null): Promise<AccessProfile | null> {
  if (!user || !user.email || !user.emailVerified) {
    return null;
  }
  const emailLower = user.email.trim().toLowerCase();
  if (emailLower === SUPER_ADMIN_EMAIL.toLowerCase()) {
    return buildAccessProfile({
      email: emailLower,
      displayName: user.displayName,
    });
  }
  if (!PATTERNS.EMAIL.test(emailLower)) {
    return buildAccessProfile({ email: emailLower, displayName: user.displayName });
  }

  try {
    const adminSnap = await getDoc(doc(db, ADMIN_EMAILS_COLLECTION, emailLower));
    if (adminSnap.exists()) {
      const data = adminSnap.data() as { divisi?: AdminDivisi; label?: string };
      return buildAccessProfile({
        email: emailLower,
        displayName: user.displayName,
        adminRecord: {
          divisi: data.divisi === '3A' ? '3A' : 'BPH',
          label: data.label,
        },
      });
    }
  } catch (error) {
    console.error('Admin email check failed:', error);
  }

  try {
    const viewerSnap = await getDoc(doc(db, ALLOWED_VIEWERS_COLLECTION, emailLower));
    if (viewerSnap.exists()) {
      const data = viewerSnap.data() as {
        nama?: string;
        organisasi?: Organisasi;
        divisi?: ViewerDivisi;
      };
      return buildAccessProfile({
        email: emailLower,
        displayName: user.displayName,
        viewerRecord: {
          nama: data.nama || user.displayName || emailLower,
          organisasi: data.organisasi === 'MPK' ? 'MPK' : 'OSIS',
          divisi: data.divisi === 'BPH' || data.divisi === '3A' ? data.divisi : 'Umum',
        },
      });
    }
  } catch (error) {
    console.error('Allowed viewer check failed:', error);
  }

  return buildAccessProfile({
    email: emailLower,
    displayName: user.displayName,
  });
}

// ---------------------------------------------------------
// System Status (Emergency Lock + Danger PIN Enabled Flag)
// ---------------------------------------------------------
export function subscribeSystemStatus(
  onData: (status: SystemStatus) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const ref = doc(db, SECURITY_CONFIG_COLLECTION, SYSTEM_STATUS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({
          isLocked: false,
          dangerPinEnabled: false,
          updatedBy: SUPER_ADMIN_EMAIL,
          updatedAt: null,
        });
        return;
      }
      const data = snap.data() as Partial<SystemStatus>;
      onData({
        isLocked: data.isLocked === true,
        reason: typeof data.reason === 'string' ? data.reason : undefined,
        dangerPinEnabled: data.dangerPinEnabled === true,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : SUPER_ADMIN_EMAIL,
        updatedAt: data.updatedAt ?? null,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${SECURITY_CONFIG_COLLECTION}/${SYSTEM_STATUS_DOC_ID}`);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function setSystemLockStatus(
  authCtx: AdminWriteAuth,
  isLocked: boolean,
  reason: string,
  dangerPinEnabled: boolean,
): Promise<void> {
  const cleanReason = reason.trim().slice(0, LIMITS.LOCK_REASON_MAX);
  const statusRef = doc(db, SECURITY_CONFIG_COLLECTION, SYSTEM_STATUS_DOC_ID);
  const batch = writeBatch(db);
  const payload: Record<string, unknown> = {
    isLocked,
    dangerPinEnabled,
    updatedBy: authCtx.actorEmail.trim().toLowerCase(),
    updatedAt: serverTimestamp(),
  };
  if (cleanReason) payload.reason = cleanReason;
  batch.set(statusRef, payload);

  appendAuditToBatch(batch, authCtx, {
    action: 'system_lock_toggle',
    targetType: 'security',
    targetLabel: 'Mode Kunci Darurat',
    summary: isLocked
      ? `Mengaktifkan kunci darurat${cleanReason ? `: ${cleanReason}` : '.'}`
      : 'Menonaktifkan kunci darurat.',
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SECURITY_CONFIG_COLLECTION}/${SYSTEM_STATUS_DOC_ID}`);
  }
}

export async function setDangerActionPin(
  authCtx: AdminWriteAuth,
  rawPin: string,
  currentStatus: Pick<SystemStatus, 'isLocked' | 'reason'>,
): Promise<void> {
  const normalized = normalizeDangerPin(rawPin);
  const check = validateDangerPin(normalized);
  if (!check.valid) {
    throw new Error(check.error || 'PIN tidak valid.');
  }

  const codeHash = await hashSha256Hex(normalized);
  const pinRef = doc(db, SECURITY_CONFIG_COLLECTION, DANGER_PIN_DOC_ID);
  const statusRef = doc(db, SECURITY_CONFIG_COLLECTION, SYSTEM_STATUS_DOC_ID);
  const batch = writeBatch(db);

  batch.set(pinRef, {
    codeHash,
    updatedBy: authCtx.actorEmail.trim().toLowerCase(),
    updatedAt: serverTimestamp(),
  });

  const statusPayload: Record<string, unknown> = {
    isLocked: currentStatus.isLocked,
    dangerPinEnabled: true,
    updatedBy: authCtx.actorEmail.trim().toLowerCase(),
    updatedAt: serverTimestamp(),
  };
  if (currentStatus.reason) statusPayload.reason = currentStatus.reason.slice(0, LIMITS.LOCK_REASON_MAX);
  batch.set(statusRef, statusPayload);

  appendAuditToBatch(batch, authCtx, {
    action: 'pin_update',
    targetType: 'security',
    targetLabel: 'PIN Aksi Sensitif',
    summary: 'Memperbarui dan mengaktifkan PIN konfirmasi hapus/reset.',
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SECURITY_CONFIG_COLLECTION}/${DANGER_PIN_DOC_ID}`);
  }
}

export async function disableDangerActionPin(
  authCtx: AdminWriteAuth,
  currentStatus: Pick<SystemStatus, 'isLocked' | 'reason'>,
): Promise<void> {
  const pinRef = doc(db, SECURITY_CONFIG_COLLECTION, DANGER_PIN_DOC_ID);
  const statusRef = doc(db, SECURITY_CONFIG_COLLECTION, SYSTEM_STATUS_DOC_ID);
  const batch = writeBatch(db);

  batch.delete(pinRef);

  const statusPayload: Record<string, unknown> = {
    isLocked: currentStatus.isLocked,
    dangerPinEnabled: false,
    updatedBy: authCtx.actorEmail.trim().toLowerCase(),
    updatedAt: serverTimestamp(),
  };
  if (currentStatus.reason) statusPayload.reason = currentStatus.reason.slice(0, LIMITS.LOCK_REASON_MAX);
  batch.set(statusRef, statusPayload);

  appendAuditToBatch(batch, authCtx, {
    action: 'pin_disable',
    targetType: 'security',
    targetLabel: 'PIN Aksi Sensitif',
    summary: 'Menonaktifkan PIN konfirmasi hapus/reset.',
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${SECURITY_CONFIG_COLLECTION}/${DANGER_PIN_DOC_ID}`);
  }
}

export async function verifyDangerPinAgainstFirestore(rawPin: string): Promise<'valid' | 'invalid'> {
  const normalized = normalizeDangerPin(rawPin);
  if (!validateDangerPin(normalized).valid) return 'invalid';
  try {
    const probeRef = doc(collection(db, DANGER_PROOFS_COLLECTION));
    await setDoc(probeRef, {
      proof: normalized,
      createdAt: serverTimestamp(),
    });
    return 'valid';
  } catch {
    return 'invalid';
  }
}

// ---------------------------------------------------------
// Admin Emails (Super Admin Only)
// ---------------------------------------------------------
export function subscribeAdminEmails(
  onData: (items: AdminEmail[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, ADMIN_EMAILS_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AdminEmail[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<AdminEmail, 'id'>;
        return {
          id: docSnap.id,
          ...data,
          divisi: data.divisi === '3A' ? '3A' : 'BPH',
        };
      });
      items.sort((a, b) => a.email.localeCompare(b.email, 'id'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ADMIN_EMAILS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function addAdminEmail(
  authCtx: AdminWriteAuth,
  rawEmail: string,
  divisi: AdminDivisi,
  rawLabel: string,
): Promise<void> {
  const email = rawEmail.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX);
  const label = rawLabel.trim().slice(0, LIMITS.LABEL_MAX);

  if (email.length < LIMITS.EMAIL_MIN || !PATTERNS.EMAIL.test(email)) {
    throw new Error('Format alamat email Google tidak valid.');
  }
  if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Email tersebut sudah terdaftar sebagai Admin Utama.');
  }

  const ref = doc(db, ADMIN_EMAILS_COLLECTION, email);
  const batch = writeBatch(db);
  const payload: Record<string, unknown> = {
    email,
    divisi,
    addedBy: authCtx.actorEmail.trim().toLowerCase(),
    createdAt: serverTimestamp(),
  };
  if (label) payload.label = label;
  batch.set(ref, payload);

  appendAuditToBatch(batch, authCtx, {
    action: 'admin_add',
    targetType: 'admin',
    targetLabel: email,
    summary: `Menambahkan admin ${divisi}${label ? ` (${label})` : ''}.`,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ADMIN_EMAILS_COLLECTION}/${email}`);
  }
}

export async function removeAdminEmail(authCtx: AdminWriteAuth, email: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  const batch = writeBatch(db);
  batch.delete(doc(db, ADMIN_EMAILS_COLLECTION, emailLower));
  appendAuditToBatch(batch, authCtx, {
    action: 'admin_remove',
    targetType: 'admin',
    targetLabel: emailLower,
    summary: 'Mencabut akses admin.',
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ADMIN_EMAILS_COLLECTION}/${emailLower}`);
  }
}

// ---------------------------------------------------------
// Allowed Viewers Allowlist (Super Admin Only)
// ---------------------------------------------------------
export function subscribeAllowedViewers(
  onData: (items: AllowedViewer[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, ALLOWED_VIEWERS_COLLECTION), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AllowedViewer[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<AllowedViewer, 'id'>;
        return {
          id: docSnap.id,
          ...data,
          organisasi: data.organisasi === 'MPK' ? 'MPK' : 'OSIS',
          divisi: data.divisi === 'BPH' || data.divisi === '3A' ? data.divisi : 'Umum',
        };
      });
      items.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, ALLOWED_VIEWERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function addAllowedViewer(
  authCtx: AdminWriteAuth,
  row: ParsedViewerRow,
): Promise<void> {
  const email = row.email.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX);
  const nama = row.nama.trim().slice(0, LIMITS.NAMA_MAX);
  if (email.length < LIMITS.EMAIL_MIN || !PATTERNS.EMAIL.test(email)) {
    throw new Error('Format alamat email Google tidak valid.');
  }
  if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Admin Utama sudah memiliki akses penuh.');
  }
  if (!nama) {
    throw new Error('Nama pemilik akun wajib diisi.');
  }

  const ref = doc(db, ALLOWED_VIEWERS_COLLECTION, email);
  const batch = writeBatch(db);
  batch.set(ref, {
    email,
    nama,
    organisasi: row.organisasi,
    divisi: row.organisasi === 'OSIS' ? 'Umum' : row.divisi,
    addedBy: authCtx.actorEmail.trim().toLowerCase(),
    createdAt: serverTimestamp(),
  });

  appendAuditToBatch(batch, authCtx, {
    action: 'viewer_add',
    targetType: 'viewer',
    targetLabel: `${nama} (${email})`,
    summary: `Mendaftarkan akses lihat ${row.organisasi}${row.organisasi === 'MPK' && row.divisi !== 'Umum' ? ` ${row.divisi}` : ''}.`,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${ALLOWED_VIEWERS_COLLECTION}/${email}`);
  }
}

export async function importAllowedViewersBatch(
  authCtx: AdminWriteAuth,
  rows: ParsedViewerRow[],
): Promise<number> {
  const limited = rows.slice(0, 150);
  if (limited.length === 0) return 0;

  const batch = writeBatch(db);
  const addedBy = authCtx.actorEmail.trim().toLowerCase();

  for (const row of limited) {
    const email = row.email.trim().toLowerCase().slice(0, LIMITS.EMAIL_MAX);
    const ref = doc(db, ALLOWED_VIEWERS_COLLECTION, email);
    batch.set(ref, {
      email,
      nama: row.nama.trim().slice(0, LIMITS.NAMA_MAX),
      organisasi: row.organisasi,
      divisi: row.organisasi === 'OSIS' ? 'Umum' : row.divisi,
      addedBy,
      createdAt: serverTimestamp(),
    });
  }

  appendAuditToBatch(batch, authCtx, {
    action: 'viewer_import',
    targetType: 'viewer',
    targetLabel: `${limited.length} email`,
    summary: `Mengimpor massal ${limited.length} akun Mode Lihat OSIS/MPK.`,
  });

  try {
    await batch.commit();
    return limited.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ALLOWED_VIEWERS_COLLECTION);
  }
}

export async function removeAllowedViewer(authCtx: AdminWriteAuth, email: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  const batch = writeBatch(db);
  batch.delete(doc(db, ALLOWED_VIEWERS_COLLECTION, emailLower));
  appendAuditToBatch(batch, authCtx, {
    action: 'viewer_remove',
    targetType: 'viewer',
    targetLabel: emailLower,
    summary: 'Mencabut akses Mode Lihat.',
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ALLOWED_VIEWERS_COLLECTION}/${emailLower}`);
  }
}

// ---------------------------------------------------------
// Audit Logs (Super Admin Read-Only)
// ---------------------------------------------------------
export function subscribeAuditLogs(
  onData: (logs: AuditLog[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, AUDIT_LOGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AuditLog[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Omit<AuditLog, 'id'>;
        return { id: docSnap.id, ...data };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, AUDIT_LOGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

// ---------------------------------------------------------
// Members & Violations (Org-Scoped Queries)
// ---------------------------------------------------------
export function subscribeMembers(
  queryOrg: Organisasi | null,
  onData: (members: Member[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = queryOrg
    ? query(
        collection(db, MEMBERS_COLLECTION),
        where('organisasi', '==', queryOrg),
        limit(250),
      )
    : query(collection(db, MEMBERS_COLLECTION), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Member[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data() as Omit<Member, 'id'>;
          return { id: docSnap.id, ...data };
        })
        .filter((item) => item.archived !== true);
      items.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MEMBERS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeViolations(
  queryOrg: Organisasi | null,
  onData: (violations: Violation[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = queryOrg
    ? query(
        collection(db, VIOLATIONS_COLLECTION),
        where('organisasi', '==', queryOrg),
        limit(500),
      )
    : query(collection(db, VIOLATIONS_COLLECTION), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Violation[] = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data() as Omit<Violation, 'id'>;
          return { id: docSnap.id, ...data };
        })
        .filter((item) => item.archived !== true);
      items.sort((a, b) => {
        const dateCmp = b.tanggal.localeCompare(a.tanggal);
        if (dateCmp !== 0) return dateCmp;
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, VIOLATIONS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createMember(authCtx: AdminWriteAuth, input: MemberFormInput): Promise<string> {
  const clean = sanitizeMemberInput(input);
  const memberRef = doc(collection(db, MEMBERS_COLLECTION));
  const batch = writeBatch(db);

  batch.set(memberRef, {
    ownerId: authCtx.googleUid,
    nama: clean.nama,
    organisasi: clean.organisasi,
    jabatan: clean.jabatan,
    kelas: clean.kelas,
    periode: clean.periode,
    poinAwal: POIN_AWAL_DEFAULT,
    totalPotongan: 0,
    sisaPoin: POIN_AWAL_DEFAULT,
    jumlahPelanggaran: 0,
    statusWarning: 'Aman',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  appendAuditToBatch(batch, authCtx, {
    action: 'member_create',
    targetType: 'member',
    targetLabel: clean.nama,
    summary: `Menambahkan anggota ${clean.organisasi} (${clean.jabatan}, kelas ${clean.kelas}).`,
  });

  try {
    await batch.commit();
    return memberRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${MEMBERS_COLLECTION}/${memberRef.id}`);
  }
}

export async function createMembersBatch(
  authCtx: AdminWriteAuth,
  inputs: MemberFormInput[],
): Promise<number> {
  const validRows = inputs.slice(0, 100).map(sanitizeMemberInput);
  if (validRows.length === 0) return 0;

  const batch = writeBatch(db);

  for (const clean of validRows) {
    const memberRef = doc(collection(db, MEMBERS_COLLECTION));
    batch.set(memberRef, {
      ownerId: authCtx.googleUid,
      nama: clean.nama,
      organisasi: clean.organisasi,
      jabatan: clean.jabatan,
      kelas: clean.kelas,
      periode: clean.periode,
      poinAwal: POIN_AWAL_DEFAULT,
      totalPotongan: 0,
      sisaPoin: POIN_AWAL_DEFAULT,
      jumlahPelanggaran: 0,
      statusWarning: 'Aman',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditToBatch(batch, authCtx, {
    action: 'member_import',
    targetType: 'member',
    targetLabel: `${validRows.length} anggota`,
    summary: `Mengimpor massal ${validRows.length} data anggota.`,
  });

  try {
    await batch.commit();
    return validRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEMBERS_COLLECTION);
  }
}

export async function updateMemberInfo(
  authCtx: AdminWriteAuth,
  memberId: string,
  input: MemberFormInput,
): Promise<void> {
  const clean = sanitizeMemberInput(input);
  const memberRef = doc(db, MEMBERS_COLLECTION, memberId);
  const batch = writeBatch(db);

  batch.update(memberRef, {
    nama: clean.nama,
    organisasi: clean.organisasi,
    jabatan: clean.jabatan,
    kelas: clean.kelas,
    periode: clean.periode,
    updatedAt: serverTimestamp(),
  });

  appendAuditToBatch(batch, authCtx, {
    action: 'member_update',
    targetType: 'member',
    targetLabel: clean.nama,
    summary: `Memperbarui biodata (${clean.organisasi}, ${clean.jabatan}, kelas ${clean.kelas}).`,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${MEMBERS_COLLECTION}/${memberId}`);
  }
}

export async function recordViolation(
  authCtx: AdminWriteAuth,
  dicatatOleh: string,
  member: Member,
  input: ViolationFormInput,
): Promise<string> {
  const deskripsi = input.deskripsi.trim().slice(0, LIMITS.DESKRIPSI_MAX);
  if (deskripsi.length < LIMITS.DESKRIPSI_MIN) {
    throw new Error('Deskripsi pelanggaran minimal 3 karakter.');
  }
  const tanggal = PATTERNS.TANGGAL.test(input.tanggal) ? input.tanggal : getTodayIso();
  const catatan = input.catatan.trim().slice(0, LIMITS.CATATAN_MAX);
  const poinMinus = getPoinMinus(input.kategori);

  const newTotalPotongan = member.totalPotongan + poinMinus;
  const newSisaPoin = calculateSisaPoin(newTotalPotongan, member.poinAwal);
  const newStatus = getWarningStatus(newSisaPoin);
  const newJumlah = member.jumlahPelanggaran + 1;

  const violationRef = doc(collection(db, VIOLATIONS_COLLECTION));
  const memberRef = doc(db, MEMBERS_COLLECTION, member.id);

  const batch = writeBatch(db);

  const violationData: Record<string, unknown> = {
    ownerId: authCtx.googleUid,
    memberId: member.id,
    memberNama: member.nama.slice(0, LIMITS.NAMA_MAX),
    organisasi: member.organisasi,
    kelas: member.kelas.slice(0, LIMITS.KELAS_MAX),
    periode: member.periode.slice(0, LIMITS.PERIODE_MAX),
    tanggal,
    kategori: input.kategori,
    poinMinus,
    deskripsi,
    dicatatOleh: (dicatatOleh.trim() || authCtx.actorEmail).slice(0, LIMITS.DICATAT_OLEH_MAX),
    createdAt: serverTimestamp(),
  };
  if (catatan) violationData.catatan = catatan;

  batch.set(violationRef, violationData);
  batch.update(memberRef, {
    totalPotongan: newTotalPotongan,
    sisaPoin: newSisaPoin,
    jumlahPelanggaran: newJumlah,
    statusWarning: newStatus,
    updatedAt: serverTimestamp(),
  });

  appendAuditToBatch(batch, authCtx, {
    action: 'violation_create',
    targetType: 'violation',
    targetLabel: member.nama,
    summary: `Mencatat ${input.kategori} (−${poinMinus} poin): ${deskripsi}`,
  });

  try {
    await batch.commit();
    return violationRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${VIOLATIONS_COLLECTION}/${violationRef.id}`);
  }
}

export async function updateViolationDetails(
  authCtx: AdminWriteAuth,
  violationId: string,
  memberNama: string,
  updates: { tanggal: string; deskripsi: string; catatan: string },
): Promise<void> {
  const deskripsi = updates.deskripsi.trim().slice(0, LIMITS.DESKRIPSI_MAX);
  if (deskripsi.length < LIMITS.DESKRIPSI_MIN) {
    throw new Error('Deskripsi pelanggaran minimal 3 karakter.');
  }
  const tanggal = PATTERNS.TANGGAL.test(updates.tanggal) ? updates.tanggal : getTodayIso();
  const catatan = updates.catatan.trim().slice(0, LIMITS.CATATAN_MAX);
  const violationRef = doc(db, VIOLATIONS_COLLECTION, violationId);

  const batch = writeBatch(db);
  batch.update(violationRef, {
    tanggal,
    deskripsi,
    catatan,
  });

  appendAuditToBatch(batch, authCtx, {
    action: 'violation_update',
    targetType: 'violation',
    targetLabel: memberNama,
    summary: `Mengubah detail pelanggaran (${tanggal}): ${deskripsi}`,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${VIOLATIONS_COLLECTION}/${violationId}`);
  }
}

export async function deleteViolationAndRestorePoints(
  authCtx: AdminWriteAuth,
  violation: Violation,
  member: Member | undefined,
): Promise<void> {
  const violationRef = doc(db, VIOLATIONS_COLLECTION, violation.id);
  const batch = writeBatch(db);
  const proofId = attachDangerProofIfProvided(batch, authCtx);
  const isSuper = authCtx.actorRole === 'super_admin';

  if (isSuper) {
    batch.delete(violationRef);
  } else {
    const vUpdate: Record<string, unknown> = { archived: true };
    if (proofId) vUpdate.lastProofId = proofId;
    batch.update(violationRef, vUpdate);
  }

  if (member) {
    const newTotalPotongan = Math.max(0, member.totalPotongan - violation.poinMinus);
    const newSisaPoin = calculateSisaPoin(newTotalPotongan, member.poinAwal);
    const newStatus = getWarningStatus(newSisaPoin);
    const newJumlah = Math.max(0, member.jumlahPelanggaran - 1);

    const memberUpdate: Record<string, unknown> = {
      totalPotongan: newTotalPotongan,
      sisaPoin: newSisaPoin,
      jumlahPelanggaran: newJumlah,
      statusWarning: newStatus,
      updatedAt: serverTimestamp(),
    };
    if (proofId) memberUpdate.lastProofId = proofId;
    batch.update(doc(db, MEMBERS_COLLECTION, member.id), memberUpdate);
  }

  appendAuditToBatch(batch, authCtx, {
    action: isSuper ? 'violation_delete' : 'violation_archive',
    targetType: 'violation',
    targetLabel: violation.memberNama,
    summary: `${isSuper ? 'Menghapus' : 'Mengarsipkan'} ${violation.kategori} (−${violation.poinMinus} poin) dan memulihkan poin.`,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${VIOLATIONS_COLLECTION}/${violation.id}`);
  }
}

export async function resetMemberPoints(
  authCtx: AdminWriteAuth,
  member: Member,
  newPeriode?: string,
): Promise<void> {
  const rawPeriode = (newPeriode ?? member.periode).trim().slice(0, LIMITS.PERIODE_MAX);
  const periode =
    PATTERNS.PERIODE.test(rawPeriode) && rawPeriode.length >= LIMITS.PERIODE_MIN
      ? rawPeriode
      : member.periode;

  try {
    const q = query(
      collection(db, VIOLATIONS_COLLECTION),
      where('memberId', '==', member.id),
      limit(300),
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    const proofId = attachDangerProofIfProvided(batch, authCtx);
    const isSuper = authCtx.actorRole === 'super_admin';

    snap.docs.forEach((d) => {
      if (isSuper) {
        batch.delete(d.ref);
      } else {
        const vUpdate: Record<string, unknown> = { archived: true };
        if (proofId) vUpdate.lastProofId = proofId;
        batch.update(d.ref, vUpdate);
      }
    });

    const memberUpdate: Record<string, unknown> = {
      totalPotongan: 0,
      sisaPoin: POIN_AWAL_DEFAULT,
      jumlahPelanggaran: 0,
      statusWarning: 'Aman',
      periode,
      updatedAt: serverTimestamp(),
    };
    if (proofId) memberUpdate.lastProofId = proofId;

    batch.update(doc(db, MEMBERS_COLLECTION, member.id), memberUpdate);

    appendAuditToBatch(batch, authCtx, {
      action: 'member_reset',
      targetType: 'member',
      targetLabel: member.nama,
      summary: `Mereset poin anggota kembali ke 100 (periode ${periode}).`,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${MEMBERS_COLLECTION}/${member.id}`);
  }
}

export async function deleteMemberWithViolations(
  authCtx: AdminWriteAuth,
  memberId: string,
  memberNama: string,
): Promise<void> {
  try {
    const q = query(
      collection(db, VIOLATIONS_COLLECTION),
      where('memberId', '==', memberId),
      limit(300),
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    const proofId = attachDangerProofIfProvided(batch, authCtx);
    const isSuper = authCtx.actorRole === 'super_admin';

    snap.docs.forEach((d) => {
      if (isSuper) {
        batch.delete(d.ref);
      } else {
        const vUpdate: Record<string, unknown> = { archived: true };
        if (proofId) vUpdate.lastProofId = proofId;
        batch.update(d.ref, vUpdate);
      }
    });

    if (isSuper) {
      batch.delete(doc(db, MEMBERS_COLLECTION, memberId));
    } else {
      const mUpdate: Record<string, unknown> = {
        archived: true,
        updatedAt: serverTimestamp(),
      };
      if (proofId) mUpdate.lastProofId = proofId;
      batch.update(doc(db, MEMBERS_COLLECTION, memberId), mUpdate);
    }

    appendAuditToBatch(batch, authCtx, {
      action: isSuper ? 'member_delete' : 'member_archive',
      targetType: 'member',
      targetLabel: memberNama,
      summary: `${isSuper ? 'Menghapus permanen' : 'Mengarsipkan'} data anggota beserta riwayat pelanggarannya.`,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${MEMBERS_COLLECTION}/${memberId}`);
  }
}

function rosterKey(nama: string, organisasi: string): string {
  return `${nama.trim().toLowerCase()}|${organisasi.trim().toUpperCase()}`;
}

export function countMissingRosterMembers(existingMembers: Member[]): number {
  const existingKeys = new Set(existingMembers.map((m) => rosterKey(m.nama, m.organisasi)));
  return OFFICIAL_ROSTER.filter((row) => !existingKeys.has(rosterKey(row.nama, row.organisasi))).length;
}

export async function loadOfficialRoster(
  authCtx: AdminWriteAuth,
  existingMembers: Member[],
): Promise<{ added: number; skipped: number }> {
  const existingKeys = new Set(existingMembers.map((m) => rosterKey(m.nama, m.organisasi)));
  const toAdd = OFFICIAL_ROSTER.filter((row) => !existingKeys.has(rosterKey(row.nama, row.organisasi)));

  if (toAdd.length === 0) {
    return { added: 0, skipped: OFFICIAL_ROSTER.length };
  }

  const batch = writeBatch(db);

  for (const row of toAdd) {
    const ref = doc(collection(db, MEMBERS_COLLECTION));
    batch.set(ref, {
      ownerId: authCtx.googleUid,
      nama: row.nama.slice(0, LIMITS.NAMA_MAX),
      organisasi: row.organisasi,
      jabatan: row.jabatan.slice(0, LIMITS.JABATAN_MAX),
      kelas: row.kelas.slice(0, LIMITS.KELAS_MAX),
      periode: DEFAULT_PERIODE,
      poinAwal: POIN_AWAL_DEFAULT,
      totalPotongan: 0,
      sisaPoin: POIN_AWAL_DEFAULT,
      jumlahPelanggaran: 0,
      statusWarning: 'Aman',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditToBatch(batch, authCtx, {
    action: 'member_import',
    targetType: 'member',
    targetLabel: 'Daftar Resmi OSIS & MPK',
    summary: `Memuat ${toAdd.length} anggota dari daftar resmi (${OFFICIAL_ROSTER.length - toAdd.length} dilewati).`,
  });

  try {
    await batch.commit();
    return {
      added: toAdd.length,
      skipped: OFFICIAL_ROSTER.length - toAdd.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MEMBERS_COLLECTION);
  }
}
