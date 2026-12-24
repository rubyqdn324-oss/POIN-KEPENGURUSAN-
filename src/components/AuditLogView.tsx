import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import type { AuditAction, AuditLog, AuditTargetType } from '../types';

interface AuditLogViewProps {
  logs: AuditLog[];
  isLoading: boolean;
}

const ACTION_LABELS: Record<AuditAction, string> = {
  member_create: 'Tambah Anggota',
  member_update: 'Edit Anggota',
  member_archive: 'Arsip Anggota',
  member_delete: 'Hapus Anggota',
  member_reset: 'Reset Poin',
  member_import: 'Impor Anggota',
  violation_create: 'Catat Pelanggaran',
  violation_update: 'Edit Pelanggaran',
  violation_archive: 'Arsip Pelanggaran',
  violation_delete: 'Hapus Pelanggaran',
  admin_add: 'Tambah Admin',
  admin_remove: 'Cabut Admin',
  viewer_add: 'Tambah Viewer',
  viewer_import: 'Impor Viewer',
  viewer_remove: 'Cabut Viewer',
  system_lock_toggle: 'Kunci Darurat',
  pin_update: 'Ubah PIN',
  pin_disable: 'Matikan PIN',
};

const TARGET_COLOR: Record<AuditTargetType, string> = {
  member: 'text-burgundy-800',
  violation: 'text-red-700',
  admin: 'text-amber-800',
  viewer: 'text-cream-700',
  security: 'text-emerald-800',
};

function formatAuditTime(log: AuditLog): string {
  const date = log.createdAt?.toDate?.();
  if (!date) return 'Baru saja';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AuditLogView({ logs, isLoading }: AuditLogViewProps) {
  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState<'Semua' | AuditTargetType>('Semua');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (targetFilter !== 'Semua' && log.targetType !== targetFilter) return false;
      if (!q) return true;
      return (
        log.actorEmail.toLowerCase().includes(q) ||
        log.targetLabel.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        (ACTION_LABELS[log.action] ?? log.action).toLowerCase().includes(q)
      );
    });
  }, [logs, search, targetFilter]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="p-4 bg-white border border-cream-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[220px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-cream-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pelaku, sasaran, atau ringkasan..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
            />
          </div>
          <select
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value as 'Semua' | AuditTargetType)}
            className="px-3 py-2 text-sm bg-white border border-cream-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-burgundy-700/20 focus:border-burgundy-700"
          >
            <option value="Semua">Semua Kategori</option>
            <option value="member">Anggota</option>
            <option value="violation">Pelanggaran</option>
            <option value="admin">Admin</option>
            <option value="viewer">Akses Lihat</option>
            <option value="security">Keamanan</option>
          </select>
        </div>

        <span className="text-xs font-mono tabular-nums text-cream-500">
          {filtered.length} catatan terbaru
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-cream-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="px-6 py-12 text-center text-sm text-cream-500">
            Memuat riwayat aktivitas admin...
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <History className="w-7 h-7 text-cream-300 mx-auto" />
            <p className="text-sm font-medium text-cream-700 mt-3">
              Belum ada aktivitas tercatat
            </p>
            <p className="text-xs text-cream-500 mt-1">
              Setiap penambahan, perubahan, arsip, reset, dan pengaturan keamanan akan muncul di
              sini secara otomatis dan tidak bisa dihapus.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-cream-50 border-b border-cream-200 text-[11px] font-semibold uppercase tracking-wide text-cream-600">
                  <th className="px-4 py-3 whitespace-nowrap">Waktu</th>
                  <th className="px-4 py-3 whitespace-nowrap">Pelaku</th>
                  <th className="px-4 py-3 whitespace-nowrap">Aksi</th>
                  <th className="px-4 py-3">Sasaran</th>
                  <th className="px-4 py-3">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 text-sm">
                {filtered.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-burgundy-50/40 transition-colors duration-150 align-top"
                  >
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-cream-600 whitespace-nowrap">
                      {formatAuditTime(log)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-mono text-cream-900">{log.actorEmail}</div>
                      <div className="text-[11px] text-cream-500 mt-0.5">
                        {log.actorRole === 'super_admin' ? 'Admin Utama' : 'Admin BPH/3A'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${TARGET_COLOR[log.targetType] ?? 'text-cream-800'}`}
                      >
                        {ACTION_LABELS[log.action] ?? log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-cream-900">
                      {log.targetLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-cream-600 leading-relaxed min-w-[220px]">
                      {log.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
