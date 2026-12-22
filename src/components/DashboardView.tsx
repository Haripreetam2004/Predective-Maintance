import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Calendar, FileSpreadsheet, Sliders } from 'lucide-react';
import type { ParsedCsvAsset } from '../lib/csvUtils';
import { formatShortDate } from '../lib/calendarUtils';
import type { NavTab, PredictionLogEntry } from '../types';

interface DashboardViewProps {
  csvRows: ParsedCsvAsset[];
  logs: PredictionLogEntry[];
  onNavigate: (tab: NavTab) => void;
  onInspectRow: (row: ParsedCsvAsset) => void;
}

export function DashboardView({
  csvRows,
  logs,
  onNavigate,
  onInspectRow,
}: DashboardViewProps) {
  const counts = useMemo(() => {
    const c = { Nominal: 0, Warning: 0, Critical: 0 };
    csvRows.forEach((r) => c[r.status]++);
    return c;
  }, [csvRows]);

  const avgConfidence = useMemo(() => {
    if (!csvRows.length) return 0;
    return Number(
      (csvRows.reduce((s, r) => s + r.confidence, 0) / csvRows.length).toFixed(1)
    );
  }, [csvRows]);

  const avgRisk = useMemo(() => {
    if (!csvRows.length) return 0;
    return Math.round(
      csvRows.reduce((s, r) => s + r.failureProbability, 0) / csvRows.length
    );
  }, [csvRows]);

  const distribution = [
    { name: 'Healthy', count: counts.Nominal, color: '#059669' },
    { name: 'Warning', count: counts.Warning, color: '#d97706' },
    { name: 'Failure Risk', count: counts.Critical, color: '#dc2626' },
  ];

  const topRisks = useMemo(() => csvRows.slice(0, 4), [csvRows]);

  return (
    <div className="space-y-5">
      {/* Intro */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Equipment Health Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Overview of monitored machines, failure risk distribution, and upcoming maintenance deadlines.
          </p>
        </div>
        <div className="font-mono text-xs tabular-nums text-slate-500">
          Avg Risk {avgRisk}% · Confidence {avgConfidence}%
        </div>
      </div>

      {/* 4 KPI cards (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Machines</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 sm:text-3xl">
            {csvRows.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Active dataset rows</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Healthy</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700 sm:text-3xl">
            {counts.Nominal}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Operating normally</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Warning</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700 sm:text-3xl">
            {counts.Warning}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Monitor closely</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Failure Risk</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-rose-700 sm:text-3xl">
            {counts.Critical}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Action recommended</div>
        </div>
      </div>

      {/* Distribution chart + Quick Actions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Fleet Health Distribution</h2>
              <p className="text-xs text-slate-500">Machines grouped by predicted risk level</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {logs.length} saved logs
            </span>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [`${v} machines`, 'Count']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontFamily: 'IBM Plex Mono',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={44} isAnimationActive={false}>
                  {distribution.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-slate-900">Quick Actions</h2>
          <p className="mb-1 text-xs text-slate-500">Jump directly into prediction tools</p>
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50"
          >
            <div className="flex items-center gap-2.5">
              <Sliders className="h-4 w-4 text-sky-700 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900">Single Prediction</div>
                <div className="text-[11px] text-slate-500">Sliders, 3D model & charts</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('batch')}
            className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50"
          >
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-sky-700 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900">Batch Prediction</div>
                <div className="text-[11px] text-slate-500">Upload CSV & export report</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="flex min-h-[48px] items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50"
          >
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-sky-700 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-slate-900">Failure Calendar</div>
                <div className="text-[11px] text-slate-500">Countdown & .ics import</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Priority Attention List (mobile-first cards, clean rows on desktop) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h2 className="text-sm font-semibold text-slate-900">Upcoming Priority Machines</h2>
          <button
            type="button"
            onClick={() => onNavigate('batch')}
            className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap"
          >
            View all
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {topRisks.map((row) => {
            const glyph = row.status === 'Critical' ? '✖' : row.status === 'Warning' ? '▲' : '●';
            const color =
              row.status === 'Critical'
                ? 'text-rose-700'
                : row.status === 'Warning'
                ? 'text-amber-700'
                : 'text-emerald-700';
            const days = Math.floor(row.rulHours / 24);
            const hrs = row.rulHours % 24;

            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onInspectRow(row)}
                className="flex min-h-[60px] w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">{row.assetCode}</span>
                    <span className={`font-medium ${color}`}>
                      <span className="mr-1" aria-hidden="true">{glyph}</span>
                      {row.status}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {row.primaryModeName} · Est. failure {formatShortDate(row.predictedFailureDate)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-5 font-mono text-xs tabular-nums sm:justify-end">
                  <span className="font-semibold text-slate-900">{row.failureProbability}% risk</span>
                  <span className="text-slate-500">{days}d {hrs}h left</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
