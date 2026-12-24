import { ShieldCheck, AlertTriangle, AlertOctagon, Ban } from 'lucide-react';
import { WARNING_META } from '../lib/constants';
import type { StatusWarning } from '../types';

interface WarningStatusBadgeProps {
  status: StatusWarning;
  compact?: boolean;
}

export function WarningStatusBadge({ status, compact = false }: WarningStatusBadgeProps) {
  const meta = WARNING_META[status];

  const Icon =
    status === 'Aman'
      ? ShieldCheck
      : status === 'Kuning'
        ? AlertTriangle
        : status === 'Merah'
          ? AlertOctagon
          : Ban;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

interface PointBarProps {
  sisaPoin: number;
  status: StatusWarning;
  showThresholds?: boolean;
}

export function PointBar({ sisaPoin, status, showThresholds = false }: PointBarProps) {
  const clamped = Math.max(0, Math.min(100, sisaPoin));
  const barColor = WARNING_META[status].barClass;

  return (
    <div className="w-full">
      <div className="relative h-2 w-full bg-cream-200 rounded-sm overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
        {showThresholds && (
          <>
            <span
              className="absolute top-0 bottom-0 w-px bg-cream-900/35"
              style={{ left: '40%' }}
              title="Batas Warning Hitam (< 40)"
            />
            <span
              className="absolute top-0 bottom-0 w-px bg-cream-900/35"
              style={{ left: '60%' }}
              title="Batas Warning Merah (< 60)"
            />
            <span
              className="absolute top-0 bottom-0 w-px bg-cream-900/35"
              style={{ left: '80%' }}
              title="Batas Warning Kuning (< 80)"
            />
          </>
        )}
      </div>
      {showThresholds && (
        <div className="relative flex justify-between text-[11px] font-mono tabular-nums text-cream-500 mt-1">
          <span>0</span>
          <span className="absolute left-[40%] -translate-x-1/2">40</span>
          <span className="absolute left-[60%] -translate-x-1/2">60</span>
          <span className="absolute left-[80%] -translate-x-1/2">80</span>
          <span>100</span>
        </div>
      )}
    </div>
  );
}
