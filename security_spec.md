# Security Spec — Poin OSIS & MPK (Zero-Trust Google-Only RBAC)

## Access Matrix
| Resource | Unauthenticated / Unregistered Google | Registered Viewer (`allowedViewers`) | Admin BPH / 3A (`adminEmails`) | Super Admin (`rubyqdn324@gmail.com`) |
|---|---|---|---|---|
| `members` | DENIED | `get`/`list` scoped by `organisasi` (`OSIS` only, `MPK` only, or both for `MPK` + `BPH`/`3A`) | `get`/`list` all; `create`/`update` when `!systemStatus.isLocked` (destructive archive/reset/point reduction require `dangerProof` if PIN enabled); `delete` DENIED | Full `get`/`list`/`create`/`update`/`delete` (bypasses lock) |
| `violations` | DENIED | `get`/`list` scoped by `organisasi` (same rule) | `get`/`list` all; `create`/`update` when `!systemStatus.isLocked` (`archived: true` requires `dangerProof` if PIN enabled); `delete` DENIED | Full `get`/`list`/`create`/`update`/`delete` (bypasses lock) |
| `adminEmails/{email}` | DENIED | DENIED | `get` own email doc only | `get`, `list`, `create`, `update`, `delete` |
| `allowedViewers/{email}` | DENIED | `get` own email doc only | `get` own email doc only | `get`, `list`, `create`, `update`, `delete` |
| `securityConfig/systemStatus` | DENIED | DENIED | `get` only | `get`, `create`, `update`, `delete` |
| `securityConfig/dangerActionPin` | DENIED | DENIED | DENIED | `get`, `create`, `update`, `delete` |
| `dangerProofs/{proofId}` | DENIED | DENIED | `create` only if SHA-256 matches `codeHash` (`get`/`list`/`update`/`delete` DENIED) | `create` only if SHA-256 matches `codeHash` (`get`/`list`/`update`/`delete` DENIED) |
| `auditLogs/{logId}` | DENIED | DENIED | `create` own actor record with `createdAt == request.time` (`get`/`list`/`update`/`delete` DENIED) | `get`, `list`, `create` (`update`/`delete` DENIED — immutable) |

## Hardened Invariants
1. **No Anonymous / Passcode Bypass**: Shared login passcodes and unauthenticated reads are completely eliminated. Every request requires a verified Google account (`request.auth.token.email_verified == true`).
2. **Sole Super Admin**: Only `rubyqdn324@gmail.com` can manage `adminEmails`, `allowedViewers`, `securityConfig/systemStatus`, `securityConfig/dangerActionPin`, and view `auditLogs`.
3. **Server-Side Org Scoping**: Non-admin viewers must query with `where('organisasi', '==', org)` unless they are registered under `MPK` with `divisi` in `['BPH', '3A']`.
4. **Emergency Lock Enforcement**: When `securityConfig/systemStatus.isLocked == true`, regular admin writes to `members` and `violations` are rejected directly by Firestore rules.
5. **PIN Confirmation for Destructive Actions**: Soft-deletes (`archived: true`), member point resets, and any point reduction (`totalPotongan < existing().totalPotongan`) by regular admins require a write-only `/dangerProofs/{proofId}` document whose SHA-256 hash matches `securityConfig/dangerActionPin.codeHash` when configured. Regular admins cannot hard-delete documents.
6. **Immutable Audit Trail**: `auditLogs` is strictly append-only (`update`/`delete` denied for everyone) and readable solely by `rubyqdn324@gmail.com`.
7. **Inactivity Auto-Lock**: Admin sessions automatically warn at 14 minutes and sign out at 15 minutes of inactivity.
8. **Point Math Integrity**: `poinAwal == 100`, `sisaPoin == max(0, 100 - totalPotongan)`, `Ringan = 4`, `Sedang = 8`, `Berat = 12`, `Sangat Berat = 24`, warning thresholds `Aman >= 80`, `Kuning 60..79`, `Merah 40..59`, `Hitam 0..39`, and atomic `getAfter` validation on violation creation remain enforced.
