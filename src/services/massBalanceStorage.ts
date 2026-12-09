import {
  AircraftMassBalanceConfig,
  MassBalanceRecord,
} from '../types/massBalance';

const RECORDS_STORAGE_KEY = 'flightops_mass_balance_records_v1';
const CONFIGS_STORAGE_KEY = 'flightops_aircraft_wb_configs_v1';

export function loadMassBalanceRecords(): MassBalanceRecord[] {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as MassBalanceRecord[];
  } catch {
    return [];
  }
}

export function persistMassBalanceRecords(records: MassBalanceRecord[]): void {
  try {
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSavedAircraftConfigs(): AircraftMassBalanceConfig[] {
  try {
    const raw = window.localStorage.getItem(CONFIGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as AircraftMassBalanceConfig[];
  } catch {
    return [];
  }
}

export function persistSavedAircraftConfigs(
  configs: AircraftMassBalanceConfig[]
): void {
  try {
    window.localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function generateMassBalanceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
