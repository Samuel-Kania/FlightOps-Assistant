export interface AircraftPerformanceReference {
  aircraftType: string;
  referenceCruiseSpeedKt: number;
  basisNote: string;
}

/**
 * Illustrative reference cruise speeds (knots TAS) kept strictly separate from
 * user-entered flight planning inputs. These are educational/illustrative values
 * only and must never be treated as approved operational flight planning speeds.
 */
const AIRCRAFT_PERFORMANCE_DATABASE: readonly AircraftPerformanceReference[] = [
  // Commercial Jets
  {
    aircraftType: 'Boeing 737-800',
    referenceCruiseSpeedKt: 453,
    basisNote: 'Illustrative typical cruise (~M0.785)',
  },
  {
    aircraftType: 'Boeing 737 MAX 8',
    referenceCruiseSpeedKt: 453,
    basisNote: 'Illustrative typical cruise (~M0.79)',
  },
  {
    aircraftType: 'Boeing 777-300ER',
    referenceCruiseSpeedKt: 490,
    basisNote: 'Illustrative typical cruise (~M0.84)',
  },
  {
    aircraftType: 'Boeing 787-9',
    referenceCruiseSpeedKt: 490,
    basisNote: 'Illustrative typical cruise (~M0.85)',
  },
  {
    aircraftType: 'Airbus A320-200',
    referenceCruiseSpeedKt: 447,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },
  {
    aircraftType: 'Airbus A320neo',
    referenceCruiseSpeedKt: 447,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },
  {
    aircraftType: 'Airbus A321neo',
    referenceCruiseSpeedKt: 450,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },
  {
    aircraftType: 'Airbus A330-300',
    referenceCruiseSpeedKt: 470,
    basisNote: 'Illustrative typical cruise (~M0.82)',
  },
  {
    aircraftType: 'Airbus A350-900',
    referenceCruiseSpeedKt: 488,
    basisNote: 'Illustrative typical cruise (~M0.85)',
  },

  // Regional Aircraft
  {
    aircraftType: 'Embraer E170',
    referenceCruiseSpeedKt: 430,
    basisNote: 'Illustrative typical cruise (~M0.75–0.78)',
  },
  {
    aircraftType: 'Embraer E190',
    referenceCruiseSpeedKt: 447,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },
  {
    aircraftType: 'Embraer E195-E2',
    referenceCruiseSpeedKt: 447,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },
  {
    aircraftType: 'De Havilland Canada DHC-8-100',
    referenceCruiseSpeedKt: 265,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'De Havilland Canada DHC-8-200',
    referenceCruiseSpeedKt: 285,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'De Havilland Canada DHC-8-300',
    referenceCruiseSpeedKt: 285,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'De Havilland Canada DHC-8-400 (Dash 8 Q400)',
    referenceCruiseSpeedKt: 360,
    basisNote: 'Illustrative high-speed turboprop cruise',
  },
  {
    aircraftType: 'ATR 42-600',
    referenceCruiseSpeedKt: 275,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'ATR 72-600',
    referenceCruiseSpeedKt: 275,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'Bombardier CRJ900',
    referenceCruiseSpeedKt: 447,
    basisNote: 'Illustrative typical cruise (~M0.78)',
  },

  // Cargo Aircraft
  {
    aircraftType: 'Boeing 747-400F',
    referenceCruiseSpeedKt: 490,
    basisNote: 'Illustrative typical cruise (~M0.84–0.85)',
  },
  {
    aircraftType: 'Boeing 767-300F',
    referenceCruiseSpeedKt: 460,
    basisNote: 'Illustrative typical cruise (~M0.80)',
  },
  {
    aircraftType: 'Boeing 777F',
    referenceCruiseSpeedKt: 490,
    basisNote: 'Illustrative typical cruise (~M0.84)',
  },
  {
    aircraftType: 'Airbus A330-200F',
    referenceCruiseSpeedKt: 470,
    basisNote: 'Illustrative typical cruise (~M0.82)',
  },

  // General Aviation
  {
    aircraftType: 'Cessna 172',
    referenceCruiseSpeedKt: 115,
    basisNote: 'Illustrative normal cruise (~75% power)',
  },
  {
    aircraftType: 'Cessna 208 Caravan',
    referenceCruiseSpeedKt: 175,
    basisNote: 'Illustrative turboprop cruise',
  },
  {
    aircraftType: 'Beechcraft King Air 350',
    referenceCruiseSpeedKt: 295,
    basisNote: 'Illustrative twin-turboprop cruise',
  },
  {
    aircraftType: 'Pilatus PC-12',
    referenceCruiseSpeedKt: 270,
    basisNote: 'Illustrative single-turboprop cruise',
  },
];

const PERFORMANCE_BY_TYPE = new Map<string, AircraftPerformanceReference>(
  AIRCRAFT_PERFORMANCE_DATABASE.map((entry) => [entry.aircraftType, entry])
);

export function getAircraftPerformanceReference(
  aircraftType: string
): AircraftPerformanceReference | null {
  return PERFORMANCE_BY_TYPE.get(aircraftType.trim()) ?? null;
}
