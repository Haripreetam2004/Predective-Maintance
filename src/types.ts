export type EquipmentModelId = 'cnc_spindle' | 'centrifugal_pump' | 'helical_gearbox';

export type ProductGrade = 'L' | 'M' | 'H';

export type HealthStatus = 'Nominal' | 'Warning' | 'Critical';

export type NavTab = 'dashboard' | 'predict' | 'batch' | 'calendar' | 'history';

export interface SensorTelemetry {
  equipmentId: EquipmentModelId;
  assetCode: string;
  grade: ProductGrade;
  airTemp: number;      // K (295 - 308)
  processTemp: number;  // K (304 - 320)
  rpm: number;          // rpm (1000 - 3000)
  torque: number;       // Nm (8 - 85)
  toolWear: number;     // min (0 - 260)
  vibration: number;    // mm/s RMS (0.4 - 12.0)
}

export interface FailureModeScore {
  code: 'HDF' | 'PWF' | 'OSF' | 'TWF' | 'VBF';
  name: string;
  shortName: string;
  score: number; // 0 - 100
  triggered: boolean;
  detail: string;
}

export interface ComponentHotspots {
  housing: number;   // 0 - 1 thermal/stress
  bearing: number;   // 0 - 1
  rotor: number;     // 0 - 1
  coupling: number;  // 0 - 1
  tool: number;      // 0 - 1
  sensor: number;    // 0 - 1
}

export interface PredictionResult {
  status: HealthStatus;
  failureProbability: number; // 0 - 100
  confidence: number;         // 0 - 100
  powerKw: number;
  deltaT: number;
  overstrainProduct: number;
  overstrainLimit: number;
  rulHours: number;
  primaryMode: {
    code: 'NONE' | 'HDF' | 'PWF' | 'OSF' | 'TWF' | 'VBF';
    name: string;
  };
  modes: FailureModeScore[];
  recommendation: string;
  hotspots: ComponentHotspots;
}

export interface TelemetrySample {
  tick: number;
  timeLabel: string;
  airTemp: number;
  processTemp: number;
  deltaT: number;
  rpm: number;
  torque: number;
  vibration: number;
  powerKw: number;
  riskPct: number;
}

export interface FleetAsset {
  id: string;
  assetCode: string;
  name: string;
  location: string;
  equipmentId: EquipmentModelId;
  grade: ProductGrade;
  uptimeHours: number;
  lastService: string;
  telemetry: SensorTelemetry;
}

export interface PredictionLogEntry {
  id: string;
  timestamp: string;
  assetCode: string;
  equipmentName: string;
  equipmentId: EquipmentModelId;
  grade: ProductGrade;
  rpm: number;
  torque: number;
  processTemp: number;
  toolWear: number;
  vibration: number;
  status: HealthStatus;
  failureProbability: number;
  confidence: number;
  primaryModeCode: string;
  rulHours: number;
}

export interface ComponentInspectionInfo {
  key: keyof ComponentHotspots;
  label: string;
  subsystem: string;
  tempK: number;
  vibrationMmS: number;
  stressPct: number;
  note: string;
}

export interface BatchRowResult {
  rowIndex: number;
  assetCode: string;
  equipmentId: EquipmentModelId;
  grade: ProductGrade;
  airTemp: number;
  processTemp: number;
  rpm: number;
  torque: number;
  toolWear: number;
  vibration: number;
  result: PredictionResult;
}
