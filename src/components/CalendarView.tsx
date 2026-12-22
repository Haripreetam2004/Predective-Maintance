import { useMemo, useRef, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Download, Plus, Upload } from 'lucide-react';
import type { ParsedCsvAsset } from '../lib/csvUtils';
import {
  exportEventsToIcs,
  formatShortDate,
  parseIcsCalendar,
  toDateKey,
  type CalendarEventItem,
} from '../lib/calendarUtils';
import { FailureCountdownCard } from './FailureCountdownCard';

interface CalendarViewProps {
  activeAsset: {
    assetCode: string;
    status: 'Nominal' | 'Warning' | 'Critical';
    failureProbability: number;
    rulHours: number;
    primaryModeName: string;
    recommendation: string;
  };
  csvAssets: ParsedCsvAsset[];
  importedEvents: CalendarEventItem[];
  onImportEvents: (events: CalendarEventItem[]) => void;
  onAddCustomEvent: (event: CalendarEventItem) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  activeAsset,
  csvAssets,
  importedEvents,
  onImportEvents,
  onAddCustomEvent,
}: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedKey, setSelectedKey] = useState(() => toDateKey(new Date()));
  const [noteTitle, setNoteTitle] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Pick soonest failing machine across uploaded CSV or active manual machine
  const soonest = useMemo(() => {
    if (csvAssets.length > 0) {
      const top = csvAssets[0];
      return {
        assetCode: top.assetCode,
        status: top.status,
        failureProbability: top.failureProbability,
        rulHours: top.rulHours,
        primaryModeName: top.primaryModeName,
        recommendation: top.recommendation,
      };
    }
    return activeAsset;
  }, [csvAssets, activeAsset]);

  // Combine predicted failure dates, preventive service dates, and imported/custom events
  const allEvents = useMemo(() => {
    const list: CalendarEventItem[] = [...importedEvents];
    const sourceList = csvAssets.length > 0 ? csvAssets : [activeAsset];

    sourceList.forEach((item) => {
      const failDate = new Date(Date.now() + item.rulHours * 3600 * 1000);
      const serviceDate = new Date(
        Date.now() + Math.max(1, Math.round(item.rulHours * 0.72)) * 3600 * 1000
      );

      list.push({
        id: `fail-${item.assetCode}`,
        title: `${item.assetCode} Failure Risk (${item.failureProbability}%)`,
        date: toDateKey(failDate),
        kind: 'failure',
        assetCode: item.assetCode,
        detail: `${item.primaryModeName} — ${item.recommendation}`,
      });

      list.push({
        id: `svc-${item.assetCode}`,
        title: `${item.assetCode} Preventive Service`,
        date: toDateKey(serviceDate),
        kind: 'service',
        assetCode: item.assetCode,
        detail: `Recommended maintenance before projected wear limit.`,
      });
    });

    return list;
  }, [csvAssets, activeAsset, importedEvents]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    allEvents.forEach((ev) => {
      const arr = map.get(ev.date) || [];
      arr.push(ev);
      map.set(ev.date, arr);
    });
    return map;
  }, [allEvents]);

  // Build month grid cells
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const todayKey = toDateKey(new Date());

  const cells: { day: number | null; key: string }[] = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push({ day: null, key: `pad-${i}` });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month, d);
    cells.push({ day: d, key: toDateKey(dateObj) });
  }

  const selectedEvents = eventsByDate.get(selectedKey) || [];

  const handleImportIcs = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseIcsCalendar(String(reader.result || ''));
      if (parsed.length === 0) {
        setImportStatus('No valid calendar events found in that .ics file.');
      } else {
        onImportEvents(parsed);
        setImportStatus(`Imported ${parsed.length} event${parsed.length > 1 ? 's' : ''} from ${file.name}.`);
      }
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleExportAll = () => {
    const exportList = allEvents.map((ev) => {
      const [yy, mm, dd] = ev.date.split('-').map(Number);
      return {
        title: ev.title,
        date: new Date(yy, mm - 1, dd, 9, 0, 0),
        description: ev.detail || ev.title,
      };
    });
    exportEventsToIcs(exportList, 'rotorsense-maintenance-schedule.ics');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const title = noteTitle.trim();
    if (!title) return;
    onAddCustomEvent({
      id: `custom-${Date.now()}`,
      title,
      date: selectedKey,
      kind: 'custom',
      detail: 'Scheduled maintenance note',
    });
    setNoteTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Failure Countdown Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track projected machine failures, recommended service dates, and imported maintenance calendars (.ics).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".ics,text/calendar"
            onChange={handleImportIcs}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Calendar (.ics)
          </button>
          <button
            type="button"
            onClick={handleExportAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Schedule
          </button>
        </div>
      </div>

      {importStatus && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
          {importStatus}
        </div>
      )}

      {/* Soonest failure live countdown */}
      <FailureCountdownCard {...soonest} />

      {/* Month Calendar Grid + Day Detail Panel */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_320px]">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedKey(toDateKey(now));
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1.5">
                {w}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              if (!cell.day) {
                return <div key={cell.key} className="h-12 rounded-lg bg-slate-50/50 sm:h-20" />;
              }
              const dayEvents = eventsByDate.get(cell.key) || [];
              const isToday = cell.key === todayKey;
              const isSelected = cell.key === selectedKey;
              const hasFailure = dayEvents.some((e) => e.kind === 'failure');
              const hasService = dayEvents.some((e) => e.kind === 'service');
              const hasImported = dayEvents.some((e) => e.kind === 'imported' || e.kind === 'custom');

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedKey(cell.key)}
                  className={`flex h-12 flex-col items-center justify-between rounded-lg border p-1.5 text-left transition-colors sm:h-20 sm:items-start sm:p-2 ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/60'
                      : 'border-slate-100 bg-white hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isToday
                        ? 'font-bold text-sky-700'
                        : isSelected
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-700'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {/* Compact indicators on mobile */}
                  <div className="flex items-center gap-1 sm:hidden">
                    {hasFailure && <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />}
                    {hasService && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    {hasImported && <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />}
                  </div>
                  {/* Labels on sm+ */}
                  <div className="hidden w-full space-y-0.5 overflow-hidden sm:block">
                    {hasFailure && (
                      <div className="truncate rounded bg-rose-50 px-1 py-0.5 text-[10px] font-medium text-rose-700">
                        Failure
                      </div>
                    )}
                    {hasService && (
                      <div className="truncate rounded bg-amber-50 px-1 py-0.5 text-[10px] font-medium text-amber-700">
                        Service
                      </div>
                    )}
                    {hasImported && !hasFailure && (
                      <div className="truncate rounded bg-slate-100 px-1 py-0.5 text-[10px] font-medium text-slate-700">
                        Event
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
            <span className="text-rose-700">■ Predicted failure</span>
            <span className="text-amber-700">■ Recommended service</span>
            <span className="text-slate-700">■ Imported / reminder</span>
          </div>
        </div>

        {/* Selected Day Details */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Selected Date</span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-slate-900">
            {formatShortDate(`${selectedKey}T12:00:00`)}
          </h3>

          <div className="mt-4 space-y-2.5">
            {selectedEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div
                  className={`font-semibold ${
                    ev.kind === 'failure'
                      ? 'text-rose-700'
                      : ev.kind === 'service'
                      ? 'text-amber-700'
                      : 'text-slate-900'
                  }`}
                >
                  {ev.title}
                </div>
                {ev.detail && <p className="mt-1 leading-relaxed text-slate-600">{ev.detail}</p>}
              </div>
            ))}
            {selectedEvents.length === 0 && (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No scheduled maintenance or predicted failures on this day.
              </p>
            )}
          </div>

          {/* Add quick maintenance reminder */}
          <form onSubmit={handleAddNote} className="mt-5 border-t border-slate-100 pt-4">
            <label htmlFor="calendar-note" className="block text-xs font-medium text-slate-700">
              Add Reminder
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="calendar-note"
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="e.g. Replace bearing #2"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-2.5 py-1.5 text-white transition-colors hover:bg-sky-700"
                aria-label="Add reminder"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
