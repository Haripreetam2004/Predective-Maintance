import { useRef, useState } from 'react';
import { CalendarPlus, Download, FileSpreadsheet, Upload } from 'lucide-react';
import {
  downloadCsvFile,
  parsePredictiveCsv,
  SIMPLE_SAMPLE_CSV,
  type ParsedCsvAsset,
} from '../lib/csvUtils';
import { exportEventsToIcs, formatShortDate } from '../lib/calendarUtils';

interface CsvPredictPanelProps {
  rows: ParsedCsvAsset[];
  fileName: string | null;
  onLoaded: (rows: ParsedCsvAsset[], name: string) => void;
  onInspectRow: (row: ParsedCsvAsset) => void;
  onOpenCalendar: () => void;
}

export function CsvPredictPanel({
  rows,
  fileName,
  onLoaded,
  onInspectRow,
  onOpenCalendar,
}: CsvPredictPanelProps) {
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const processText = (text: string, name: string) => {
    const parsed = parsePredictiveCsv(text);
    if (parsed.error) {
      setErrorMsg(parsed.error);
      return;
    }
    setErrorMsg(null);
    onLoaded(parsed.rows, name);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => processText(String(reader.result || ''), file.name);
    reader.readAsText(file);
  };

  const handleExportResults = () => {
    const header =
      'Machine ID,Type,Status,Failure Risk %,Confidence %,Primary Mode,RUL Hours,Predicted Failure Date,Recommendation\n';
    const body = rows
      .map(
        (r) =>
          `${r.assetCode},${r.grade},${r.status},${r.failureProbability},${r.confidence},"${r.primaryModeName}",${r.rulHours},${formatShortDate(r.predictedFailureDate)},"${r.recommendation.replace(/"/g, '""')}"`
      )
      .join('\n');
    downloadCsvFile('rotorsense-predictions.csv', header + body);
  };

  const handleExportCalendar = () => {
    exportEventsToIcs(
      rows.map((r) => ({
        title: `${r.assetCode} Failure Risk (${r.failureProbability}%)`,
        date: new Date(r.predictedFailureDate),
        description: `${r.status} · ${r.primaryModeName} — ${r.recommendation}`,
      })),
      'rotorsense-csv-failures.ics'
    );
  };

  const criticalCount = rows.filter((r) => r.status === 'Critical').length;
  const warningCount = rows.filter((r) => r.status === 'Warning').length;
  const soonest = rows[0];

  return (
    <div className="space-y-5">
      {/* Drag & drop CSV upload box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-7 text-center transition-colors ${
          dragging ? 'border-sky-500 bg-sky-50' : 'border-slate-300 bg-white'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            if (inputRef.current) inputRef.current.value = '';
          }}
          className="hidden"
        />
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700">
          <Upload className="h-5 w-5" />
        </div>
        <h2 className="mt-3 text-base font-semibold text-slate-900">
          Upload CSV to Predict Machine Failures
        </h2>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          Accepts AI4I or custom sensor CSVs with Machine ID, Type (L/M/H), Air Temp, Process Temp, RPM, Torque, Tool Wear, and optional Vibration.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose CSV File
          </button>
          <button
            type="button"
            onClick={() => processText(SIMPLE_SAMPLE_CSV, 'sample-machines.csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Load Sample CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsvFile('rotorsense-template.csv', SIMPLE_SAMPLE_CSV)}
            className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
          >
            Download Template
          </button>
        </div>

        {errorMsg && <p className="mt-3 text-xs text-rose-700">{errorMsg}</p>}
      </div>

      {/* Results section */}
      {rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Prediction Results
                {fileName && <span className="ml-2 font-mono text-xs font-normal text-slate-500">· {fileName}</span>}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>{rows.length} machines</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700">{criticalCount} Critical</span>
                <span className="text-amber-700">{warningCount} Warning</span>
                {soonest && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Soonest: <strong className="font-mono text-slate-900">{soonest.assetCode}</strong> ({formatShortDate(soonest.predictedFailureDate)})
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCalendar}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                View Calendar
              </button>
              <button
                type="button"
                onClick={handleExportCalendar}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Export .ics
              </button>
              <button
                type="button"
                onClick={handleExportResults}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="divide-y divide-slate-100 md:hidden">
            {rows.map((r) => {
              const glyph = r.status === 'Critical' ? '✖' : r.status === 'Warning' ? '▲' : '●';
              const color =
                r.status === 'Critical'
                  ? 'text-rose-700'
                  : r.status === 'Warning'
                  ? 'text-amber-700'
                  : 'text-emerald-700';
              const days = Math.floor(r.rulHours / 24);
              const hrs = r.rulHours % 24;

              return (
                <div key={`m-${r.id}`} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900">{r.assetCode}</span>
                        <span className="text-slate-500">Type {r.grade}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-600">{r.primaryModeName}</div>
                    </div>
                    <span className={`text-xs font-semibold ${color}`}>
                      <span className="mr-1" aria-hidden="true">{glyph}</span>
                      {r.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-700">
                    <span>Risk {r.failureProbability}%</span>
                    <span>{days}d {hrs}h left</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-500">
                      Est. {formatShortDate(r.predictedFailureDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectRow(r)}
                      className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:border-sky-300 hover:bg-sky-50"
                    >
                      View 3D & Charts
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                  <th className="px-4 py-3 font-medium">Machine</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Risk</th>
                  <th className="px-4 py-3 font-medium">Primary Cause</th>
                  <th className="px-4 py-3 font-medium text-right">Countdown</th>
                  <th className="px-4 py-3 font-medium">Est. Failure Date</th>
                  <th className="px-4 py-3 font-medium text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const glyph = r.status === 'Critical' ? '✖' : r.status === 'Warning' ? '▲' : '●';
                  const color =
                    r.status === 'Critical'
                      ? 'text-rose-700'
                      : r.status === 'Warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700';
                  const days = Math.floor(r.rulHours / 24);
                  const hrs = r.rulHours % 24;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium text-slate-900">{r.assetCode}</span>
                        <span className="ml-2 text-slate-500">Type {r.grade}</span>
                      </td>
                      <td className={`px-4 py-3 font-medium ${color}`}>
                        <span className="mr-1" aria-hidden="true">
                          {glyph}
                        </span>
                        {r.status}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {r.failureProbability}%
                      </td>
                      <td className="px-4 py-3 text-slate-700">{r.primaryModeName}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {days}d {hrs}h
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatShortDate(r.predictedFailureDate)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectRow(r)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800 whitespace-nowrap"
                        >
                          View 3D
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
