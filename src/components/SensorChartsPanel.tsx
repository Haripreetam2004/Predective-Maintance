import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PredictionResult, TelemetrySample } from '../types';

interface SensorChartsPanelProps {
  history: TelemetrySample[];
  prediction: PredictionResult;
  streaming: boolean;
}

export function SensorChartsPanel({
  history,
  prediction,
  streaming,
}: SensorChartsPanelProps) {
  const modeData = prediction.modes.map((m) => ({
    name: m.name,
    code: m.code,
    score: m.score,
  }));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* 1. Simple Live Sensor Trend */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Live Sensor Readings</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {streaming ? 'Process temperature (K) & vibration (mm/s)' : 'Stream paused'}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-600">
            ΔT {prediction.deltaT.toFixed(1)} K
          </span>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="timeLabel"
                tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                minTickGap={26}
              />
              <YAxis
                yAxisId="temp"
                domain={[296, 319]}
                tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <YAxis
                yAxisId="vib"
                orientation="right"
                domain={[0, 11]}
                tick={{ fontSize: 10, fill: '#0284c7', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={false}
                width={32}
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
                labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
              />
              <ReferenceLine
                yAxisId="vib"
                y={4.5}
                stroke="#d97706"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="processTemp"
                name="Process Temp (K)"
                stroke="#0f172a"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                yAxisId="vib"
                type="monotone"
                dataKey="vibration"
                name="Vibration (mm/s)"
                stroke="#0284c7"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Simple Failure Risk Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Failure Risk Factors</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Estimated risk by failure category (%)
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-600">
            Overall {prediction.failureProbability}%
          </span>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={modeData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 6, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'IBM Plex Mono' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={108}
                tick={{ fontSize: 11, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(v: unknown) => [`${v}%`, 'Risk']}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'IBM Plex Mono',
                  color: '#f8fafc',
                }}
              />
              <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false}>
                {modeData.map((entry) => (
                  <Cell
                    key={entry.code}
                    fill={
                      entry.score >= 70
                        ? '#dc2626'
                        : entry.score >= 40
                        ? '#d97706'
                        : '#0284c7'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
