import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  FileSpreadsheet,
  History as HistoryIcon,
  LayoutDashboard,
  Sliders,
  Upload,
} from 'lucide-react';
import type {
  EquipmentModelId,
  NavTab,
  PredictionLogEntry,
  SensorTelemetry,
  TelemetrySample,
} from './types';
import { EQUIPMENT_CATALOG, evaluateTelemetry } from './lib/predictiveModel';
import { INITIAL_HISTORY } from './lib/fleetData';
import { parsePredictiveCsv, SIMPLE_SAMPLE_CSV, type ParsedCsvAsset } from './lib/csvUtils';
import type { CalendarEventItem } from './lib/calendarUtils';
import { DashboardView } from './components/DashboardView';
import { EquipmentViewport3D } from './components/EquipmentViewport3D';
import { SensorControlsPanel } from './components/SensorControlsPanel';
import { SensorChartsPanel } from './components/SensorChartsPanel';
import { FailureCountdownCard } from './components/FailureCountdownCard';
import { CsvPredictPanel } from './components/CsvPredictPanel';
import { CalendarView } from './components/CalendarView';
import { HistoryView } from './components/HistoryView';

const HISTORY_STORAGE_KEY = 'rotorsense_history_v1';
const CALENDAR_STORAGE_KEY = 'rotorsense_calendar_v1';

function parseHashTab(): NavTab {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'dashboard' || hash === 'batch' || hash === 'calendar' || hash === 'history') {
    return hash;
  }
  return 'predict';
}

function formatClock(date: Date): string {
  return date.toTimeString().slice(0, 8);
}

function formatTimestamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d} ${formatClock(date).slice(0, 5)}`;
}

function seedTelemetryHistory(base: SensorTelemetry): TelemetrySample[] {
  const now = Date.now();
  const rows: TelemetrySample[] = [];
  for (let i = 19; i >= 0; i--) {
    const wave = Math.sin(i * 0.65);
    const wave2 = Math.cos(i * 0.42);
    const airTemp = Number((base.airTemp + wave2 * 0.25).toFixed(2));
    const processTemp = Number((base.processTemp + wave * 0.35).toFixed(2));
    const vibration = Number(Math.max(0.35, base.vibration + wave * 0.16).toFixed(2));
    const rpm = Math.round(base.rpm + wave2 * 12);
    const torque = Number((base.torque + wave * 0.7).toFixed(1));
    const pred = evaluateTelemetry({ ...base, airTemp, processTemp, vibration, rpm, torque });
    rows.push({
      tick: 20 - i,
      timeLabel: formatClock(new Date(now - i * 1000)),
      airTemp,
      processTemp,
      deltaT: pred.deltaT,
      rpm,
      torque,
      vibration,
      powerKw: pred.powerKw,
      riskPct: pred.failureProbability,
    });
  }
  return rows;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'predict', label: 'Predict', icon: Sliders },
  { id: 'batch', label: 'Batch', icon: FileSpreadsheet },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'history', label: 'History', icon: HistoryIcon },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() => parseHashTab());
  const [telemetry, setTelemetry] = useState<SensorTelemetry>(
    EQUIPMENT_CATALOG.cnc_spindle.defaultTelemetry
  );
  const [streaming, setStreaming] = useState(true);
  const [historyBuffer, setHistoryBuffer] = useState<TelemetrySample[]>(() =>
    seedTelemetryHistory(EQUIPMENT_CATALOG.cnc_spindle.defaultTelemetry)
  );
  const [csvRows, setCsvRows] = useState<ParsedCsvAsset[]>(
    () => parsePredictiveCsv(SIMPLE_SAMPLE_CSV).rows
  );
  const [csvFileName, setCsvFileName] = useState<string | null>('sample-machines.csv');

  const [logs, setLogs] = useState<PredictionLogEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_HISTORY;
  });

  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const headerCsvRef = useRef<HTMLInputElement>(null);
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  useEffect(() => {
    const onHashChange = () => setActiveTab(parseHashTab());
    window.addEventListener('hashchange', onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/predict');
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    window.location.hash = `#/${tab}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(calendarEvents));
    } catch {
      // ignore
    }
  }, [calendarEvents]);

  // Subtle live sensor drift when streaming is active
  useEffect(() => {
    if (!streaming) return;
    const interval = window.setInterval(() => {
      const base = telemetryRef.current;
      const now = new Date();
      setHistoryBuffer((prev) => {
        const lastTick = prev.length ? prev[prev.length - 1].tick : 0;
        const airTemp = Number((base.airTemp + (Math.random() - 0.5) * 0.3).toFixed(2));
        const processTemp = Number((base.processTemp + (Math.random() - 0.5) * 0.4).toFixed(2));
        const vibration = Number(
          Math.max(0.3, base.vibration + (Math.random() - 0.5) * 0.32).toFixed(2)
        );
        const rpm = Math.max(950, base.rpm + Math.round((Math.random() - 0.5) * 16));
        const torque = Number(Math.max(5, base.torque + (Math.random() - 0.5) * 0.9).toFixed(1));
        const samplePred = evaluateTelemetry({
          ...base,
          airTemp,
          processTemp,
          vibration,
          rpm,
          torque,
        });

        return [
          ...prev.slice(-19),
          {
            tick: lastTick + 1,
            timeLabel: formatClock(now),
            airTemp,
            processTemp,
            deltaT: samplePred.deltaT,
            rpm,
            torque,
            vibration,
            powerKw: samplePred.powerKw,
            riskPct: samplePred.failureProbability,
          },
        ];
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [streaming]);

  const prediction = useMemo(() => evaluateTelemetry(telemetry), [telemetry]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const handleTelemetryPatch = useCallback((patch: Partial<SensorTelemetry>) => {
    setTelemetry((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectEquipment = useCallback((id: EquipmentModelId) => {
    const def = EQUIPMENT_CATALOG[id].defaultTelemetry;
    setTelemetry(def);
    setHistoryBuffer(seedTelemetryHistory(def));
  }, []);

  const handleSavePrediction = useCallback(() => {
    const current = telemetryRef.current;
    const res = evaluateTelemetry(current);
    const meta = EQUIPMENT_CATALOG[current.equipmentId];
    const entry: PredictionLogEntry = {
      id: `log-${Date.now()}`,
      timestamp: formatTimestamp(new Date()),
      assetCode: current.assetCode,
      equipmentName: meta.name,
      equipmentId: current.equipmentId,
      grade: current.grade,
      rpm: Math.round(current.rpm),
      torque: Number(current.torque.toFixed(1)),
      processTemp: Number(current.processTemp.toFixed(1)),
      toolWear: Math.round(current.toolWear),
      vibration: Number(current.vibration.toFixed(1)),
      status: res.status,
      failureProbability: res.failureProbability,
      confidence: res.confidence,
      primaryModeCode: res.primaryMode.code,
      rulHours: res.rulHours,
    };
    setLogs((prev) => [entry, ...prev].slice(0, 80));
    showToast(`Saved ${current.assetCode} — ${res.status} (${res.failureProbability}% risk)`);
  }, [showToast]);

  const handleCsvLoaded = useCallback(
    (rows: ParsedCsvAsset[], name: string) => {
      setCsvRows(rows);
      setCsvFileName(name);
      if (rows[0]) {
        setTelemetry(rows[0].telemetry);
        setHistoryBuffer(seedTelemetryHistory(rows[0].telemetry));
      }
      showToast(`Predicted ${rows.length} machines from ${name}`);
    },
    [showToast]
  );

  const handleHeaderCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parsePredictiveCsv(String(reader.result || ''));
      if (parsed.error) {
        showToast(parsed.error);
      } else {
        handleCsvLoaded(parsed.rows, file.name);
        navigate('batch');
      }
      if (headerCsvRef.current) headerCsvRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleInspectCsvRow = useCallback(
    (row: ParsedCsvAsset) => {
      setTelemetry(row.telemetry);
      setHistoryBuffer(seedTelemetryHistory(row.telemetry));
      navigate('predict');
      showToast(`Viewing ${row.assetCode} in 3D & live charts`);
    },
    [navigate, showToast]
  );

  const activeCountdown = {
    assetCode: telemetry.assetCode,
    status: prediction.status,
    failureProbability: prediction.failureProbability,
    rulHours: prediction.rulHours,
    primaryModeName: prediction.primaryMode.name,
    recommendation: prediction.recommendation,
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F6F9] text-slate-900">
      {/* Top Bar: Compact on mobile, full 3-zone on desktop */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[52px] max-w-[1320px] items-center justify-between gap-4 px-4 sm:h-14 sm:gap-8 sm:px-6 lg:px-8">
          <a
            href="#/dashboard"
            onClick={(e) => {
              e.preventDefault();
              navigate('dashboard');
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            Predictive Maintenance
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <a
                  key={item.id}
                  href={`#/${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.id);
                  }}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute right-0 -bottom-[17px] left-0 h-0.5 bg-sky-600" />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Primary Action */}
          <div className="shrink-0">
            <input
              ref={headerCsvRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleHeaderCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => headerCsvRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 sm:px-4 sm:py-2"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload CSV</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content with bottom padding for mobile fixed nav */}
      <main className="mx-auto max-w-[1320px] px-4 pt-5 pb-24 sm:px-6 sm:pt-6 md:pb-8 lg:px-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            csvRows={csvRows}
            logs={logs}
            onNavigate={navigate}
            onInspectRow={handleInspectCsvRow}
          />
        )}

        {activeTab === 'predict' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                  Single Prediction
                </h1>
                <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                  Evaluate machine health, inspect the 3D model, and track failure countdown.
                </p>
              </div>
              <div className="font-mono text-xs tabular-nums text-slate-500">
                {telemetry.assetCode} · Power {prediction.powerKw.toFixed(2)} kW
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[336px_1fr]">
              <SensorControlsPanel
                telemetry={telemetry}
                streaming={streaming}
                onToggleStream={() => setStreaming((s) => !s)}
                onChange={handleTelemetryPatch}
                onSelectEquipment={handleSelectEquipment}
                onApplyPreset={(presetId) => {
                  const presetMap: Record<string, Partial<SensorTelemetry>> = {
                    nominal: {
                      airTemp: 299.2,
                      processTemp: 309.8,
                      rpm: 1580,
                      torque: 37.5,
                      toolWear: 84,
                      vibration: 1.9,
                    },
                    overheat: {
                      airTemp: 303.6,
                      processTemp: 311.4,
                      rpm: 1290,
                      torque: 46.8,
                      toolWear: 132,
                      vibration: 3.4,
                    },
                    bearing_wear: {
                      airTemp: 300.8,
                      processTemp: 312.6,
                      rpm: 1820,
                      torque: 42.0,
                      toolWear: 196,
                      vibration: 6.4,
                    },
                    overload: {
                      airTemp: 301.2,
                      processTemp: 313.8,
                      rpm: 2140,
                      torque: 64.5,
                      toolWear: 168,
                      vibration: 5.2,
                    },
                    critical: {
                      airTemp: 304.2,
                      processTemp: 312.1,
                      rpm: 1260,
                      torque: 70.2,
                      toolWear: 228,
                      vibration: 8.8,
                    },
                  };
                  if (presetMap[presetId]) handleTelemetryPatch(presetMap[presetId]);
                }}
                onReset={() => handleSelectEquipment(telemetry.equipmentId)}
                onSavePrediction={handleSavePrediction}
              />

              <div className="flex min-w-0 flex-col gap-5">
                <FailureCountdownCard
                  {...activeCountdown}
                  compact
                  onOpenCalendar={() => navigate('calendar')}
                />
                <EquipmentViewport3D
                  equipmentId={telemetry.equipmentId}
                  telemetry={telemetry}
                  prediction={prediction}
                />
              </div>
            </div>

            <SensorChartsPanel
              history={historyBuffer}
              prediction={prediction}
              streaming={streaming}
            />
          </div>
        )}

        {activeTab === 'batch' && (
          <div className="space-y-5">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                Batch Prediction
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                Upload a sensor CSV file to score multiple machines, view countdowns, and export reports.
              </p>
            </div>
            <CsvPredictPanel
              rows={csvRows}
              fileName={csvFileName}
              onLoaded={handleCsvLoaded}
              onInspectRow={handleInspectCsvRow}
              onOpenCalendar={() => navigate('calendar')}
            />
          </div>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            activeAsset={activeCountdown}
            csvAssets={csvRows}
            importedEvents={calendarEvents}
            onImportEvents={(events) => {
              setCalendarEvents((prev) => [...prev, ...events]);
              showToast(`Imported ${events.length} calendar event${events.length > 1 ? 's' : ''}`);
            }}
            onAddCustomEvent={(ev) => {
              setCalendarEvents((prev) => [...prev, ev]);
              showToast('Reminder added to calendar');
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            logs={logs}
            onClear={() => {
              setLogs([]);
              showToast('History cleared');
            }}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="mt-8 hidden border-t border-slate-200 bg-white md:block">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-slate-500 sm:flex-row lg:px-8">
          <span>Predictive Maintenance System</span>
          <span>Client-side diagnostics · CSV & .ics calendar support</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (5 thumb-zone tabs, h-16) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-16 grid-cols-5 items-center border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-sky-700' : 'text-slate-500'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Toast positioned above mobile bottom nav */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 left-4 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-center text-xs font-medium text-white shadow-lg sm:left-auto sm:max-w-sm md:right-5 md:bottom-5"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
