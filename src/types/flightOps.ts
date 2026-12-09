export type ModuleId =
  | 'overview'
  | 'route'
  | 'fuel'
  | 'mass-balance'
  | 'weather'
  | 'flight-plan';

export interface Airport {
  icao: string;
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  elevationFt: number;
  featured?: boolean;
}

export interface AircraftCategoryGroup {
  category: string;
  aircraft: string[];
}

export interface RouteCalculation {
  departure: Airport;
  destination: Airport;
  cruiseSpeedKt: number;
  distanceNm: number;
  distanceKm: number;
  estimatedMinutes: number;
  initialTrackDeg: number;
}

export type FuelUnit = 'kg' | 'lbs' | 'L' | 'gal';

export interface FuelInputs {
  aircraftType: string;
  unit: FuelUnit;
  trip: number;
  contingency: number;
  alternate: number;
  finalReserve: number;
  additional: number;
}

export interface WeatherCloudLayer {
  cover: string;
  baseFt: number | null;
}

export interface WeatherMetarData {
  raw: string;
  stationName: string | null;
  observationTime: string | null;
  flightCategory: string | null;
  windDirection: string | number | null;
  windSpeedKt: number | null;
  windGustKt: number | null;
  visibility: string | number | null;
  temperatureC: number | null;
  dewPointC: number | null;
  pressureHpa: number | null;
  pressureInHg: number | null;
  weatherPhenomena: string | null;
  clouds: WeatherCloudLayer[];
}

export interface WeatherTafData {
  raw: string;
  issueTime: string | null;
  validFrom: string | null;
  validTo: string | null;
}

export interface WeatherStationReport {
  icao: string;
  available: boolean;
  source: string;
  fetchedAt: string;
  metar: WeatherMetarData | null;
  taf: WeatherTafData | null;
  message?: string;
}

export interface FlightPlanFuelSummary {
  unit: FuelUnit;
  trip: number;
  contingency: number;
  alternate: number;
  finalReserve: number;
  additional: number;
  total: number;
}

export interface FlightPlanRecord {
  id: string;
  flightId: string;
  aircraftRegistration: string;
  aircraftType: string;
  departureIcao: string;
  destinationIcao: string;
  alternateIcao: string;
  departureDateUtc: string;
  departureTimeUtc: string;
  estimatedDurationMin: number;
  estimatedArrivalUtc: string;
  cruiseSpeedKt: number;
  distanceNm: number | null;
  distanceKm: number | null;
  routeDescription: string;
  fuel: FlightPlanFuelSummary;
  weatherSummary: string;
  massBalanceSummary?: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}
