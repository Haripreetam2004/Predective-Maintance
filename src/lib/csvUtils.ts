import type { EquipmentModelId, HealthStatus, ProductGrade, SensorTelemetry } from '../types';
import { evaluateTelemetry } from './predictiveModel';

export interface ParsedCsvAsset {
  id: string;
  assetCode: string;
  equipmentId: EquipmentModelId;
  grade: ProductGrade;
  telemetry: SensorTelemetry;
  status: HealthStatus;
  failureProbability: number;
  confidence: number;
  primaryModeName: string;
  rulHours: number;
  predictedFailureDate: string; // ISO string
  recommendation: string;
}

export const SIMPLE_SAMPLE_CSV = `Machine ID,Type,Air temperature [K],Process temperature [K],Rotational speed [rpm],Torque [Nm],Tool wear [min],Vibration [mm/s]
M-101,M,299.4,309.8,1560,38.2,92,2.1
M-102,L,303.7,311.6,1280,64.2,214,7.3
M-103,H,298.8,309.6,1740,33.6,64,1.8
M-104,M,300.6,312.2,1990,44.5,158,4.4
M-105,L,301.4,311.5,1410,54.8,184,4.8
M-106,M,301.8,313.9,2140,59.5,192,6.1
M-107,H,298.5,309.4,1510,41.0,52,1.4
M-108,L,304.2,312.1,1260,70.2,228,8.6`;

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function findHeaderIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  for (const cand of candidates) {
    const key = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const exact = normalized.indexOf(key);
    if (exact !== -1) return exact;
  }
  for (const cand of candidates) {
    const key = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const partial = normalized.findIndex((h) => h.includes(key));
    if (partial !== -1) return partial;
  }
  return -1;
}

function inferEquipment(code: string, rawType: string): EquipmentModelId {
  const s = `${code} ${rawType}`.toLowerCase();
  if (s.includes('pump') || s.includes('pmp')) return 'centrifugal_pump';
  if (s.includes('gear') || s.includes('gbx')) return 'helical_gearbox';
  return 'cnc_spindle';
}

export function parsePredictiveCsv(raw: string): { rows: ParsedCsvAsset[]; error: string | null } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], error: 'Please provide a header row and at least one data row.' };
  }

  const headers = splitCsvLine(lines[0]);
  const iId = findHeaderIndex(headers, ['machineid', 'assetcode', 'asset', 'productid', 'udi', 'id', 'name']);
  const iEq = findHeaderIndex(headers, ['equipmentid', 'equipment', 'machine']);
  const iType = findHeaderIndex(headers, ['type', 'grade', 'quality']);
  const iAir = findHeaderIndex(headers, ['airtemperaturek', 'airtempk', 'airtemp', 'airtemperature']);
  const iProc = findHeaderIndex(headers, ['processtemperaturek', 'processtempk', 'processtemp', 'processtemperature']);
  const iRpm = findHeaderIndex(headers, ['rotationalspeedrpm', 'rotationalspeed', 'rpm', 'speed']);
  const iTorque = findHeaderIndex(headers, ['torquenm', 'torque']);
  const iWear = findHeaderIndex(headers, ['toolwearmin', 'toolwear', 'wear']);
  const iVib = findHeaderIndex(headers, ['vibrationmms', 'vibrationrms', 'vibration', 'vib']);

  // Fallback to positional mapping if header names aren't recognized
  const hasKnown = iAir !== -1 || iProc !== -1 || iRpm !== -1 || iTorque !== -1;

  const nowMs = Date.now();
  const rows: ParsedCsvAsset[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 4) continue;

    const getVal = (idx: number, fallbackIdx: number, def = '') => {
      if (hasKnown && idx !== -1 && cols[idx] !== undefined) return cols[idx];
      if (!hasKnown && cols[fallbackIdx] !== undefined) return cols[fallbackIdx];
      return def;
    };

    const assetCode = getVal(iId, 0, `M-${100 + i}`).trim() || `M-${100 + i}`;
    const eqRaw = iEq !== -1 ? cols[iEq] || '' : '';
    const equipmentId = inferEquipment(assetCode, eqRaw);
    const gradeRaw = getVal(iType, 1, 'M').toUpperCase();
    const grade: ProductGrade = gradeRaw.startsWith('L') ? 'L' : gradeRaw.startsWith('H') ? 'H' : 'M';

    const num = (val: string, fallback: number) => {
      const n = parseFloat(val);
      return Number.isFinite(n) ? n : fallback;
    };

    const airTemp = num(getVal(iAir, 2, '299.5'), 299.5);
    const processTemp = num(getVal(iProc, 3, '310.0'), 310.0);
    const rpm = num(getVal(iRpm, 4, '1550'), 1550);
    const torque = num(getVal(iTorque, 5, '40.0'), 40.0);
    const toolWear = num(getVal(iWear, 6, '95'), 95);
    const vibFallback = Number(Math.max(1.1, Math.min(9.5, (torque / 22) + (toolWear / 120) * 1.4)).toFixed(1));
    const vibration = num(getVal(iVib, 7, String(vibFallback)), vibFallback);

    const telemetry: SensorTelemetry = {
      equipmentId,
      assetCode,
      grade,
      airTemp,
      processTemp,
      rpm,
      torque,
      toolWear,
      vibration,
    };

    const pred = evaluateTelemetry(telemetry);
    const failureDate = new Date(nowMs + pred.rulHours * 3600 * 1000);

    rows.push({
      id: `csv-${i}-${assetCode}`,
      assetCode,
      equipmentId,
      grade,
      telemetry,
      status: pred.status,
      failureProbability: pred.failureProbability,
      confidence: pred.confidence,
      primaryModeName: pred.primaryMode.name,
      rulHours: pred.rulHours,
      predictedFailureDate: failureDate.toISOString(),
      recommendation: pred.recommendation,
    });
  }

  if (rows.length === 0) {
    return {
      rows: [],
      error: 'No valid rows found. Download the sample template to verify your CSV columns.',
    };
  }

  // Sort most urgent failures first
  rows.sort((a, b) => a.rulHours - b.rulHours);
  return { rows, error: null };
}

export function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
