import { Play, Pause, RotateCcw } from 'lucide-react';
import type { EquipmentModelId, ProductGrade, SensorTelemetry } from '../types';
import { EQUIPMENT_CATALOG, FAULT_PRESETS } from '../lib/predictiveModel';

interface SensorControlsPanelProps {
  telemetry: SensorTelemetry;
  streaming: boolean;
  onToggleStream: () => void;
  onChange: (patch: Partial<SensorTelemetry>) => void;
  onSelectEquipment: (id: EquipmentModelId) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
  onSavePrediction: () => void;
}

interface SliderFieldProps {
  id: string;
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  hint: string;
  onChange: (val: number) => void;
}

function SliderField({
  id,
  label,
  value,
  unit,
  min,
  max,
  step,
  decimals = 1,
  hint,
  onChange,
}: SliderFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-700">
          {label}
        </label>
        <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
          {value.toFixed(decimals)}
          <span className="ml-1 text-[11px] font-normal text-slate-500">{unit}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="telemetry-slider"
      />
      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-400">
        <span>{min}</span>
        <span className="font-sans text-slate-500">{hint}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

export function SensorControlsPanel({
  telemetry,
  streaming,
  onToggleStream,
  onChange,
  onSelectEquipment,
  onApplyPreset,
  onReset,
  onSavePrediction,
}: SensorControlsPanelProps) {
  const equipmentList = Object.values(EQUIPMENT_CATALOG);
  const grades: ProductGrade[] = ['L', 'M', 'H'];

  return (
    <aside className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Telemetry Parameters</h2>
          <p className="mt-0.5 text-xs text-slate-500">Adjust sensors to drive 3D twin & risk model</p>
        </div>
        <button
          type="button"
          onClick={onToggleStream}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            streaming
              ? 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
          title={streaming ? 'Pause live sensor jitter' : 'Resume live sensor stream'}
        >
          {streaming ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              Live
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              Paused
            </>
          )}
        </button>
      </div>

      {/* Equipment Model Selector */}
      <div className="mt-4 space-y-2">
        <div className="text-xs font-medium text-slate-700">3D Equipment Twin</div>
        <div className="grid grid-cols-1 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {equipmentList.map((eq) => {
            const active = eq.id === telemetry.equipmentId;
            return (
              <button
                key={eq.id}
                type="button"
                onClick={() => onSelectEquipment(eq.id)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {eq.shortName.replace('Centrifugal ', '').replace('Helical ', '').replace('Milling ', '')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quality Grade Selector */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-700">Duty Grade</span>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {grades.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onChange({ grade: g })}
              className={`rounded-md px-3 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                telemetry.grade === g
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Sensor Sliders */}
      <div className="mt-5 space-y-4">
        <SliderField
          id="slider-air-temp"
          label="Air Temperature"
          value={telemetry.airTemp}
          unit="K"
          min={295}
          max={306}
          step={0.1}
          hint="Ambient"
          onChange={(v) => onChange({ airTemp: v })}
        />
        <SliderField
          id="slider-proc-temp"
          label="Process Temperature"
          value={telemetry.processTemp}
          unit="K"
          min={304}
          max={318}
          step={0.1}
          hint="Target ΔT ≥ 8.6 K"
          onChange={(v) => onChange({ processTemp: v })}
        />
        <SliderField
          id="slider-rpm"
          label="Rotational Speed"
          value={telemetry.rpm}
          unit="rpm"
          min={1100}
          max={2900}
          step={10}
          decimals={0}
          hint="Drives 3D rotor"
          onChange={(v) => onChange({ rpm: v })}
        />
        <SliderField
          id="slider-torque"
          label="Shaft Torque"
          value={telemetry.torque}
          unit="Nm"
          min={10}
          max={80}
          step={0.5}
          hint="Band 3.5–9.0 kW"
          onChange={(v) => onChange({ torque: v })}
        />
        <SliderField
          id="slider-wear"
          label="Tool Wear"
          value={telemetry.toolWear}
          unit="min"
          min={0}
          max={250}
          step={1}
          decimals={0}
          hint="Service ~200 min"
          onChange={(v) => onChange({ toolWear: v })}
        />
        <SliderField
          id="slider-vib"
          label="Vibration RMS"
          value={telemetry.vibration}
          unit="mm/s"
          min={0.5}
          max={10}
          step={0.1}
          hint="ISO Zone C > 4.5"
          onChange={(v) => onChange({ vibration: v })}
        />
      </div>

      {/* Fault Injection Scenarios */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-2 text-xs font-medium text-slate-700">Simulate Scenario</div>
        <div className="flex flex-wrap gap-1.5">
          {FAULT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
              title={preset.description}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onSavePrediction}
          className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap"
        >
          Log Snapshot
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          aria-label="Reset sensor parameters"
          title="Reset parameters"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
}
