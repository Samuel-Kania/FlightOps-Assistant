import { Airport, FuelUnit, RouteCalculation } from '../types/flightOps';

const EARTH_RADIUS_NM = 3440.065;
const NM_TO_KM = 1.852;

// Standard Jet-A1 density at 15°C: 0.80 kg/L
const KG_PER_LB = 0.45359237;
const LITERS_PER_US_GAL = 3.785411784;
const JET_A1_KG_PER_LITER = 0.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function calculateGreatCircleDistanceNm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_NM * c;
}

export function calculateInitialBearingDeg(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return Math.round(bearing);
}

export function calculateRouteMetrics(
  departure: Airport,
  destination: Airport,
  cruiseSpeedKt: number
): RouteCalculation {
  const distanceNm = calculateGreatCircleDistanceNm(
    departure.lat,
    departure.lng,
    destination.lat,
    destination.lng
  );
  const distanceKm = distanceNm * NM_TO_KM;
  const safeSpeed = cruiseSpeedKt > 0 ? cruiseSpeedKt : 1;
  const estimatedMinutes = Math.round((distanceNm / safeSpeed) * 60);
  const initialTrackDeg = calculateInitialBearingDeg(
    departure.lat,
    departure.lng,
    destination.lat,
    destination.lng
  );

  return {
    departure,
    destination,
    cruiseSpeedKt,
    distanceNm: Math.round(distanceNm * 10) / 10,
    distanceKm: Math.round(distanceKm * 10) / 10,
    estimatedMinutes,
    initialTrackDeg,
  };
}

export function formatDurationHm(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatDurationClock(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function calculateArrivalTimeUtc(
  departureTimeUtc: string,
  durationMinutes: number
): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(departureTimeUtc.trim());
  if (!match) return '--:-- UTC';
  const startHours = Number(match[1]);
  const startMins = Number(match[2]);
  if (startHours > 23 || startMins > 59) return '--:-- UTC';

  const totalStart = startHours * 60 + startMins;
  const totalArrival = totalStart + Math.max(0, Math.round(durationMinutes));
  const dayOffset = Math.floor(totalArrival / 1440);
  const arrivalMod = totalArrival % 1440;
  const arrH = Math.floor(arrivalMod / 60);
  const arrM = arrivalMod % 60;
  const timeStr = `${String(arrH).padStart(2, '0')}:${String(arrM).padStart(2, '0')} UTC`;
  return dayOffset > 0 ? `${timeStr} (+${dayOffset}d)` : timeStr;
}

export function formatCoordinateDms(value: number, isLat: boolean): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const dir = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  const degPad = isLat ? 2 : 3;
  return `${String(deg).padStart(degPad, '0')}°${String(min).padStart(2, '0')}'${dir}`;
}

export function formatDecimalCoords(lat: number, lng: number): string {
  const latStr = `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'}`;
  const lngStr = `${Math.abs(lng).toFixed(4)}°${lng >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lngStr}`;
}

export function fuelToKg(value: number, unit: FuelUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  switch (unit) {
    case 'kg':
      return value;
    case 'lbs':
      return value * KG_PER_LB;
    case 'L':
      return value * JET_A1_KG_PER_LITER;
    case 'gal':
      return value * LITERS_PER_US_GAL * JET_A1_KG_PER_LITER;
  }
}

export function kgToFuel(kg: number, unit: FuelUnit): number {
  if (!Number.isFinite(kg) || kg < 0) return 0;
  switch (unit) {
    case 'kg':
      return kg;
    case 'lbs':
      return kg / KG_PER_LB;
    case 'L':
      return kg / JET_A1_KG_PER_LITER;
    case 'gal':
      return kg / (LITERS_PER_US_GAL * JET_A1_KG_PER_LITER);
  }
}

export function convertFuelValue(value: number, fromUnit: FuelUnit, toUnit: FuelUnit): number {
  if (fromUnit === toUnit) return value;
  const kg = fuelToKg(value, fromUnit);
  return Math.round(kgToFuel(kg, toUnit) * 10) / 10;
}

export function getAllFuelEquivalents(value: number, unit: FuelUnit): Record<FuelUnit, number> {
  const kg = fuelToKg(value, unit);
  return {
    kg: Math.round(kg * 10) / 10,
    lbs: Math.round(kgToFuel(kg, 'lbs') * 10) / 10,
    L: Math.round(kgToFuel(kg, 'L') * 10) / 10,
    gal: Math.round(kgToFuel(kg, 'gal') * 10) / 10,
  };
}

export const FUEL_UNIT_LABELS: Record<FuelUnit, string> = {
  kg: 'Kilograms (kg)',
  lbs: 'Pounds (lbs)',
  L: 'Litres (L)',
  gal: 'US Gallons (gal)',
};

export const FUEL_UNIT_SHORT: Record<FuelUnit, string> = {
  kg: 'kg',
  lbs: 'lbs',
  L: 'L',
  gal: 'gal',
};

export function formatUtcTimeShort(isoString: string | null): string {
  if (!isoString) return 'Unavailable';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${day} ${mon} · ${hh}:${mm} UTC`;
}
