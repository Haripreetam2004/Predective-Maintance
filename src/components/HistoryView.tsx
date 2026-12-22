import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Trash2 } from 'lucide-react';
import type { PredictionLogEntry } from '../types';

interface HistoryViewProps {
  logs: PredictionLogEntry[];
  onClear: () => void;
}

export function HistoryView({ logs, onClear }: HistoryViewProps) {
  const chartData = useMemo(
    () =>
      [...logs]
        .reverse()
        .map((entry, idx) => ({
          idx: idx + 1,
          label: entry.assetCode,
          risk: entry.failureProbability,
          confidence: entry.confidence,
        })),
    [logs]
  );

  const exportCsv = () => {
    const header =
      'timestamp,asset_code,equipment,grade,rpm,torque_nm,process_temp_k,tool_wear_min,vibration_rms,status,failure_prob_pct,confidence_pct,mode,rul_hours\n';
    const body = logs
      .map(
        (l) =>
          `${l.timestamp},${l.assetCode},"${l.equipmentName}",${l.grade},${l.rpm},${l.torque},${l.processTemp},${l.toolWear},${l.vibration},${l.status},${l.failureProbability},${l.confidence},${l.primaryModeCode},${l.rulHours}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rotorsense-prediction-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Prediction History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Saved diagnostic snapshots stored locally in your browser with risk and confidence trends.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!logs.length}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={!logs.length}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Log
          </button>
        </div>
      </div>

      {/* Trend chart */}
      {chartData.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Risk & Confidence Trend</h2>
              <p className="text-xs text-slate-500">Chronological progression across logged evaluations</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-600" />
                Failure Risk %
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-900" />
                Confidence %
              </span>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontFamily: 'IBM Plex Mono',
                    color: '#f8fafc',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="risk"
                  name="Failure Risk (%)"
                  stroke="#0284c7"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="confidence"
                  name="Confidence (%)"
                  stroke="#0f172a"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                  dot={{ r: 2.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* History table / mobile cards */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Mobile Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {logs.map((entry) => {
            const glyph =
              entry.status === 'Critical' ? '✖' : entry.status === 'Warning' ? '▲' : '●';
            const color =
              entry.status === 'Critical'
                ? 'text-rose-700'
                : entry.status === 'Warning'
                ? 'text-amber-700'
                : 'text-emerald-700';

            return (
              <div key={`mh-${entry.id}`} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-slate-900">
                      {entry.assetCode}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {entry.equipmentName} · {entry.timestamp}
                    </div>
                  </div>
                  <span className={`text-xs font-semibold ${color}`}>
                    <span className="mr-1" aria-hidden="true">{glyph}</span>
                    {entry.status}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center font-mono text-[11px] tabular-nums">
                  <div>
                    <div className="font-sans text-[10px] text-slate-500">Risk</div>
                    <div className="font-semibold text-slate-900">{entry.failureProbability}%</div>
                  </div>
                  <div>
                    <div className="font-sans text-[10px] text-slate-500">Conf.</div>
                    <div className="font-medium text-slate-800">{entry.confidence.toFixed(1)}%</div>
                  </div>
                  <div>
                    <div className="font-sans text-[10px] text-slate-500">RUL</div>
                    <div className="font-medium text-slate-800">{entry.rulHours} h</div>
                  </div>
                </div>
              </div>
            );
          })}
          {logs.length === 0 && (
            <div className="px-4 py-10 text-center text-xs text-slate-500">
              No predictions saved yet.
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Asset</th>
                <th className="px-4 py-3 font-medium">Equipment</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Speed</th>
                <th className="px-4 py-3 font-medium text-right">Torque</th>
                <th className="px-4 py-3 font-medium text-right">Vib</th>
                <th className="px-4 py-3 font-medium text-right">Risk</th>
                <th className="px-4 py-3 font-medium text-right">Conf.</th>
                <th className="px-4 py-3 font-medium text-right">RUL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((entry) => {
                const glyph =
                  entry.status === 'Critical' ? '✖' : entry.status === 'Warning' ? '▲' : '●';
                const color =
                  entry.status === 'Critical'
                    ? 'text-rose-700'
                    : entry.status === 'Warning'
                    ? 'text-amber-700'
                    : 'text-emerald-700';

                return (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-500">
                      {entry.timestamp}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">
                      {entry.assetCode}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {entry.equipmentName} · {entry.grade}
                    </td>
                    <td className={`px-4 py-3 font-medium ${color}`}>
                      <span className="mr-1" aria-hidden="true">
                        {glyph}
                      </span>
                      {entry.status}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {Math.round(entry.rpm)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {entry.torque.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {entry.vibration.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {entry.failureProbability}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {entry.confidence.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {entry.rulHours} h
                    </td>
                  </tr>
                );
              })}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-500">
                    No snapshots logged yet. Use “Log Snapshot” in the Predict tab.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
