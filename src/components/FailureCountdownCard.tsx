import { useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import type { HealthStatus } from '../types';
import { exportEventsToIcs, formatShortDate } from '../lib/calendarUtils';

interface FailureCountdownCardProps {
  assetCode: string;
  status: HealthStatus;
  failureProbability: number;
  rulHours: number;
  primaryModeName: string;
  recommendation: string;
  compact?: boolean;
  onOpenCalendar?: () => void;
}

function splitRemaining(ms: number) {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export function FailureCountdownCard({
  assetCode,
  status,
  failureProbability,
  rulHours,
  primaryModeName,
  recommendation,
  compact = false,
  onOpenCalendar,
}: FailureCountdownCardProps) {
  const [targetMs, setTargetMs] = useState(() => Date.now() + rulHours * 3600 * 1000);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setTargetMs(Date.now() + rulHours * 3600 * 1000);
  }, [assetCode, rulHours]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = splitRemaining(targetMs - nowMs);
  const failureDate = new Date(targetMs);
  const serviceDate = new Date(Date.now() + Math.max(1, Math.round(rulHours * 0.72)) * 3600 * 1000);

  const statusColor =
    status === 'Critical'
      ? 'text-rose-700'
      : status === 'Warning'
      ? 'text-amber-700'
      : 'text-emerald-700';

  const statusGlyph = status === 'Critical' ? '✖' : status === 'Warning' ? '▲' : '●';

  const handleExport = () => {
    exportEventsToIcs(
      [
        {
          title: `Preventive Service: ${assetCode}`,
          date: serviceDate,
          description: `Recommended service before projected failure (${primaryModeName}). ${recommendation}`,
        },
        {
          title: `Predicted Failure Risk: ${assetCode} (${failureProbability}%)`,
          date: failureDate,
          description: `Estimated end of useful life (${rulHours} hrs). ${recommendation}`,
        },
      ],
      `${assetCode.toLowerCase()}-failure-countdown.ics`
    );
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500">
            Predicted Failure Countdown · <span className="font-mono text-slate-700">{assetCode}</span>
          </div>
          <div className={`mt-1 text-base font-semibold ${statusColor}`}>
            <span className="mr-1.5" aria-hidden="true">
              {statusGlyph}
            </span>
            {status} ({failureProbability}% risk)
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Open Calendar
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Export .ics
          </button>
        </div>
      </div>

      {/* Live ticking countdown */}
      <div className={`mt-4 grid grid-cols-4 gap-1.5 sm:gap-3 ${compact ? '' : ''}`}>
        {[
          { label: 'Days', value: remaining.days },
          { label: 'Hrs', value: remaining.hours },
          { label: 'Min', value: remaining.minutes },
          { label: 'Sec', value: remaining.seconds },
        ].map((unit) => (
          <div
            key={unit.label}
            className="rounded-lg border border-slate-100 bg-slate-50 px-1.5 py-2 text-center sm:px-3 sm:py-2.5"
          >
            <div className="font-mono text-lg font-semibold tabular-nums text-slate-900 sm:text-2xl">
              {String(unit.value).padStart(2, '0')}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500 sm:text-[11px]">{unit.label}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <span>
          Service by <strong className="font-medium text-slate-900">{formatShortDate(serviceDate)}</strong>
        </span>
        <span>
          Est. failure <strong className="font-medium text-slate-900">{formatShortDate(failureDate)}</strong>
        </span>
      </div>
    </div>
  );
}
