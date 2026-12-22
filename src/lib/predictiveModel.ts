import type {
  EquipmentModelId,
  FailureModeScore,
  HealthStatus,
  PredictionResult,
  ProductGrade,
  SensorTelemetry,
} from '../types';

export interface EquipmentMeta {
  id: EquipmentModelId;
  name: string;
  shortName: string;
  category: string;
  ratedRpm: number;
  ratedTorque: number;
  defaultAssetCode: string;
  defaultTelemetry: SensorTelemetry;
}

export const EQUIPMENT_CATALOG: Record<EquipmentModelId, EquipmentMeta> = {
  cnc_spindle: {
    id: 'cnc_spindle',
    name: 'CNC Milling Spindle',
    shortName: 'Milling Spindle',
    category: 'High-Speed Machining',
    ratedRpm: 1580,
    ratedTorque: 38.5,
    defaultAssetCode: 'CNC-SP-04',
    defaultTelemetry: {
      equipmentId: 'cnc_spindle',
      assetCode: 'CNC-SP-04',
      grade: 'M',
      airTemp: 299.4,
      processTemp: 309.8,
      rpm: 1560,
      torque: 38.2,
      toolWear: 92,
      vibration: 2.1,
    },
  },
  centrifugal_pump: {
    id: 'centrifugal_pump',
    name: 'Centrifugal Pump Unit',
    shortName: 'Centrifugal Pump',
    category: 'Fluid Process Line',
    ratedRpm: 1750,
    ratedTorque: 34.0,
    defaultAssetCode: 'PMP-CF-11',
    defaultTelemetry: {
      equipmentId: 'centrifugal_pump',
      assetCode: 'PMP-CF-11',
      grade: 'H',
      airTemp: 298.8,
      processTemp: 309.6,
      rpm: 1740,
      torque: 33.6,
      toolWear: 64,
      vibration: 1.8,
    },
  },
  helical_gearbox: {
    id: 'helical_gearbox',
    name: 'Helical Gearbox Assembly',
    shortName: 'Helical Gearbox',
    category: 'Power Transmission',
    ratedRpm: 1420,
    ratedTorque: 48.0,
    defaultAssetCode: 'GBX-HL-02',
    defaultTelemetry: {
      equipmentId: 'helical_gearbox',
      assetCode: 'GBX-HL-02',
      grade: 'L',
      airTemp: 300.1,
      processTemp: 310.2,
      rpm: 1425,
      torque: 46.5,
      toolWear: 118,
      vibration: 2.9,
    },
  },
};

export interface FaultPreset {
  id: string;
  label: string;
  description: string;
  patch: Partial<SensorTelemetry>;
}

export const FAULT_PRESETS: FaultPreset[] = [
  {
    id: 'nominal',
    label: 'Nominal Load',
    description: 'Balanced steady-state parameters inside safe envelope',
    patch: {
      airTemp: 299.2,
      processTemp: 309.8,
      rpm: 1580,
      torque: 37.5,
      toolWear: 84,
      vibration: 1.9,
    },
  },
  {
    id: 'overheat',
    label: 'Heat Dissipation Drift',
    description: 'Compressed ΔT margin at low shaft speed triggers HDF risk',
    patch: {
      airTemp: 303.6,
      processTemp: 311.4,
      rpm: 1290,
      torque: 46.8,
      toolWear: 132,
      vibration: 3.4,
    },
  },
  {
    id: 'bearing_wear',
    label: 'Bearing Wear',
    description: 'Elevated triaxial RMS vibration and tool degradation',
    patch: {
      airTemp: 300.8,
      processTemp: 312.6,
      rpm: 1820,
      torque: 42.0,
      toolWear: 196,
      vibration: 6.4,
    },
  },
  {
    id: 'overload',
    label: 'Power Overload',
    description: 'Shaft power exceeds 9.0 kW continuous ceiling with high torque',
    patch: {
      airTemp: 301.2,
      processTemp: 313.8,
      rpm: 2140,
      torque: 64.5,
      toolWear: 168,
      vibration: 5.2,
    },
  },
  {
    id: 'critical',
    label: 'Critical Overstrain',
    description: 'Compound wear, torque, and vibration approaching immediate fault',
    patch: {
      airTemp: 304.2,
      processTemp: 312.1,
      rpm: 1260,
      torque: 70.2,
      toolWear: 228,
      vibration: 8.8,
    },
  },
];

const OVERSTRAIN_LIMITS: Record<ProductGrade, number> = {
  L: 11000,
  M: 12000,
  H: 13000,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function evaluateTelemetry(t: SensorTelemetry): PredictionResult {
  const deltaT = Number((t.processTemp - t.airTemp).toFixed(2));
  const powerWatts = t.torque * t.rpm * ((2 * Math.PI) / 60);
  const powerKw = Number((powerWatts / 1000).toFixed(2));
  const overstrainProduct = Math.round(t.toolWear * t.torque);
  const overstrainLimit = OVERSTRAIN_LIMITS[t.grade];

  // 1. Heat Dissipation Failure (HDF): deltaT < 8.6K & rpm < 1380 + high ambient/process load
  const hdfMargin = (8.6 - deltaT) * 1.45 + (1380 - t.rpm) * 0.0065 + Math.max(0, t.processTemp - 313) * 0.35;
  const hdfScore = Math.round(clamp(sigmoid(hdfMargin - 0.65) * 100, 2, 99));
  const hdfTriggered = (deltaT < 8.6 && t.rpm < 1380) || hdfScore >= 72;

  // 2. Power Failure (PWF): outside [3.5 kW, 9.0 kW]
  let pwfRaw = 0;
  if (powerWatts < 3500) {
    pwfRaw = (3500 - powerWatts) / 420;
  } else if (powerWatts > 9000) {
    pwfRaw = (powerWatts - 9000) / 560;
  } else {
    const distLow = (powerWatts - 3500) / 5500;
    const distHigh = (9000 - powerWatts) / 5500;
    const edgeProximity = 1 - Math.min(distLow, distHigh) * 2;
    pwfRaw = -2.8 + edgeProximity * 1.9;
  }
  const pwfScore = Math.round(clamp(sigmoid(pwfRaw) * 100, 2, 99));
  const pwfTriggered = powerWatts < 3500 || powerWatts > 9000;

  // 3. Overstrain Failure (OSF): toolWear * torque > grade limit
  const osfRatio = overstrainProduct / overstrainLimit;
  const osfScore = Math.round(clamp(sigmoid((osfRatio - 0.86) * 8.5) * 100, 2, 99));
  const osfTriggered = overstrainProduct > overstrainLimit;

  // 4. Tool Wear Failure (TWF): 200 - 240 min wear window
  const twfScore = Math.round(clamp(sigmoid((t.toolWear - 196) * 0.085) * 100, 2, 99));
  const twfTriggered = t.toolWear >= 208;

  // 5. Bearing & Vibration Anomaly (VBF / ISO 10816)
  const vbfScore = Math.round(clamp(sigmoid((t.vibration - 4.7) * 0.95) * 100, 2, 99));
  const vbfTriggered = t.vibration >= 5.6;

  const modes: FailureModeScore[] = [
    {
      code: 'HDF',
      name: 'Heat Dissipation',
      shortName: 'Thermal',
      score: hdfScore,
      triggered: hdfTriggered,
      detail: `ΔT ${deltaT.toFixed(1)} K at ${Math.round(t.rpm)} rpm (safe ΔT ≥ 8.6 K)`,
    },
    {
      code: 'PWF',
      name: 'Power Envelope',
      shortName: 'Power',
      score: pwfScore,
      triggered: pwfTriggered,
      detail: `${powerKw.toFixed(2)} kW shaft output (band 3.50–9.00 kW)`,
    },
    {
      code: 'OSF',
      name: 'Overstrain Load',
      shortName: 'Overstrain',
      score: osfScore,
      triggered: osfTriggered,
      detail: `${overstrainProduct.toLocaleString()} min·Nm (limit ${overstrainLimit.toLocaleString()})`,
    },
    {
      code: 'TWF',
      name: 'Tool Wear',
      shortName: 'Wear',
      score: twfScore,
      triggered: twfTriggered,
      detail: `${Math.round(t.toolWear)} min accumulated wear (service ~200 min)`,
    },
    {
      code: 'VBF',
      name: 'Bearing Vibration',
      shortName: 'Vibration',
      score: vbfScore,
      triggered: vbfTriggered,
      detail: `${t.vibration.toFixed(2)} mm/s RMS (ISO Zone C > 4.5 mm/s)`,
    },
  ];

  // Combine independent risk probabilities with weighted peak emphasis
  const sortedModes = [...modes].sort((a, b) => b.score - a.score);
  const peak = sortedModes[0];
  const combinedSurvival = modes.reduce((acc, m) => acc * (1 - (m.score / 100) * 0.72), 1);
  const blended = clamp(Math.round((1 - combinedSurvival) * 58 + peak.score * 0.56), 3, 99);

  const triggeredCount = modes.filter((m) => m.triggered).length;
  let status: HealthStatus = 'Nominal';
  if (triggeredCount > 0 || blended >= 68) {
    status = 'Critical';
  } else if (blended >= 38) {
    status = 'Warning';
  }

  // Calibrated ensemble confidence: highest when signal clearly sits inside safe or fault region
  const marginDistance = Math.abs(blended - 50) / 50;
  const confidence = Number(clamp(82.4 + marginDistance * 15.8 - (t.vibration > 3.5 && blended < 55 ? 3.2 : 0), 79.0, 99.1).toFixed(1));

  // Estimated Remaining Useful Life (hours)
  const rulHours = Math.max(
    2,
    Math.round(
      Math.pow(1 - blended / 104, 1.55) * 920 +
        (status === 'Nominal' ? Math.max(0, (220 - t.toolWear) * 1.4) : 0)
    )
  );

  let recommendation = 'Continue scheduled condition monitoring; all parameters reside within ISO nominal limits.';
  if (status === 'Critical') {
    switch (peak.code) {
      case 'HDF':
        recommendation = 'Inspect coolant manifold and fan shroud immediately; ΔT heat rejection margin is exhausted.';
        break;
      case 'PWF':
        recommendation = 'Reduce feed torque or trim drive frequency to restore shaft output inside 3.5–9.0 kW.';
        break;
      case 'OSF':
        recommendation = 'Schedule immediate stop for tool indexing and load calibration before fracture threshold.';
        break;
      case 'TWF':
        recommendation = 'Replace cutting insert or impeller wear ring now; cumulative wear has entered end-of-life.';
        break;
      case 'VBF':
        recommendation = 'Isolate rotor assembly and inspect angular-contact bearings for spalling or shaft misalignment.';
        break;
    }
  } else if (status === 'Warning') {
    switch (peak.code) {
      case 'HDF':
        recommendation = 'Verify cabinet airflow and thermal oil viscosity; ΔT margin is narrowing under sustained load.';
        break;
      case 'PWF':
        recommendation = 'Monitor motor current draw during peak passes; operating point is nearing power ceiling.';
        break;
      case 'OSF':
        recommendation = 'Plan preventive tool change at next shift break to avoid overstrain coupling fatigue.';
        break;
      case 'TWF':
        recommendation = 'Queue replacement tooling and tighten inspection cadence to every 15 operating minutes.';
        break;
      case 'VBF':
        recommendation = 'Run grease relubrication and balance check; harmonic vibration is entering advisory Zone C.';
        break;
    }
  }

  // Normalized component hotspots for 3D thermal & stress visualization
  const thermalLoad = clamp((t.processTemp - 306) / 11 + (hdfScore / 100) * 0.45, 0.05, 1);
  const vibLoad = clamp((t.vibration - 0.8) / 8.5, 0.04, 1);
  const powerLoad = clamp((pwfScore / 100) * 0.75 + (t.torque - 20) / 80, 0.08, 1);

  return {
    status,
    failureProbability: blended,
    confidence,
    powerKw,
    deltaT,
    overstrainProduct,
    overstrainLimit,
    rulHours,
    primaryMode:
      status === 'Nominal' && peak.score < 32
        ? { code: 'NONE', name: 'Healthy Operating Envelope' }
        : { code: peak.code, name: peak.name },
    modes,
    recommendation,
    hotspots: {
      housing: clamp(thermalLoad * 0.85 + vibLoad * 0.2, 0.06, 1),
      bearing: clamp(vibLoad * 0.9 + thermalLoad * 0.35, 0.08, 1),
      rotor: clamp(powerLoad * 0.75 + thermalLoad * 0.35, 0.08, 1),
      coupling: clamp(powerLoad * 0.85 + (osfScore / 100) * 0.35, 0.06, 1),
      tool: clamp((twfScore / 100) * 0.82 + (osfScore / 100) * 0.42, 0.05, 1),
      sensor: clamp(vibLoad * 0.6 + (blended / 100) * 0.5, 0.05, 1),
    },
  };
}

export function generateFftSpectrum(rpm: number, vibration: number, wear: number, phase: number) {
  const shaftHz = rpm / 60;
  const wearFactor = wear / 220;
  const bins = [
    { label: '0.5×', freq: `${(shaftHz * 0.5).toFixed(0)} Hz`, amp: 0.14 * vibration * (1 + wearFactor * 0.9) },
    { label: '1×', freq: `${shaftHz.toFixed(0)} Hz`, amp: 0.68 * vibration * (0.94 + Math.sin(phase) * 0.06) },
    { label: '2×', freq: `${(shaftHz * 2).toFixed(0)} Hz`, amp: 0.42 * vibration * (0.88 + wearFactor * 0.45 + Math.cos(phase * 1.3) * 0.05) },
    { label: '3×', freq: `${(shaftHz * 3).toFixed(0)} Hz`, amp: 0.24 * vibration * (0.8 + wearFactor * 0.65) },
    { label: 'BPFO', freq: `${(shaftHz * 3.6).toFixed(0)} Hz`, amp: 0.18 * vibration * (0.5 + wearFactor * 1.85 + Math.sin(phase * 1.9) * 0.08) },
    { label: 'BPFI', freq: `${(shaftHz * 5.4).toFixed(0)} Hz`, amp: 0.14 * vibration * (0.4 + wearFactor * 1.45) },
    { label: 'GMF', freq: `${(shaftHz * 8.2).toFixed(0)} Hz`, amp: 0.11 * vibration * (0.55 + Math.cos(phase * 0.8) * 0.07) },
    { label: 'HF', freq: `${(shaftHz * 12).toFixed(0)} Hz`, amp: 0.08 * vibration * (0.6 + wearFactor * 0.9) },
  ];
  return bins.map((b) => ({
    ...b,
    amp: Number(Math.max(0.05, b.amp).toFixed(2)),
    limit: 3.6,
  }));
}

export function generateOperatingEnvelope() {
  const points: { rpm: number; minTorque: number; maxTorque: number }[] = [];
  for (let rpm = 1000; rpm <= 3000; rpm += 100) {
    const omega = rpm * ((2 * Math.PI) / 60);
    points.push({
      rpm,
      minTorque: Number((3500 / omega).toFixed(1)),
      maxTorque: Number((9000 / omega).toFixed(1)),
    });
  }
  return points;
}
