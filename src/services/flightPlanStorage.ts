import { FlightPlanRecord } from '../types/flightOps';

const STORAGE_KEY = 'flightops_assistant_plans_v1';

export function loadFlightPlans(): FlightPlanRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as FlightPlanRecord[];
  } catch {
    return [];
  }
}

export function persistFlightPlans(plans: FlightPlanRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function generatePlanId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
