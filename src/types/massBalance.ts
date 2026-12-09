export type MassUnit = 'kg' | 'lbs';
export type ArmUnit = 'm' | 'in';
export type CalculationMethod = 'arm-moment' | 'index-mac';
export type PassengerMassMode = 'standard' | 'individual';

export type AssessmentOutcome =
  | 'pass'
  | 'review-required'
  | 'over-limit'
  | 'insufficient-data';

export type ParameterStatus =
  | 'within-limit'
  | 'review-required'
  | 'over-limit'
  | 'insufficient-data';

export interface CgEnvelopePoint {
  id: string;
  mass: number;
  fwdLimit: number;
  aftLimit: number;
}

export interface PassengerZoneConfig {
  id: string;
  name: string;
  arm: number | null;
  maxSeats: number;
  maxMass: number | null;
}

export type CompartmentCategory =
  | 'forward-baggage'
  | 'aft-baggage'
  | 'cargo'
  | 'other';

export interface CompartmentConfig {
  id: string;
  name: string;
  category: CompartmentCategory;
  arm: number | null;
  maxMass: number | null;
}

export interface CombinedCompartmentRestriction {
  id: string;
  label: string;
  compartmentIds: string[];
  maxCombinedMass: number;
}

export interface FuelTankConfig {
  id: string;
  name: string;
  arm: number | null;
  maxMass: number | null;
}

export interface AircraftMassBalanceConfig {
  id: string;
  aircraftType: string;
  registration: string;
  configurationName: string;
  sourceReference: string;
  isVerified: boolean;
  isPreloadedReference: boolean;
  massUnit: MassUnit;
  armUnit: ArmUnit;
  calculationMethod: CalculationMethod;
  bem: number | null;
  bemArm: number | null;
  bemMomentOverride: number | null;
  bemIndex: number | null;
  lemac: number | null;
  macLength: number | null;
  indexDatum: number | null;
  indexConstant: number | null;
  mzfm: number | null;
  mtom: number | null;
  mlm: number | null;
  cgEnvelope: CgEnvelopePoint[];
  passengerZones: PassengerZoneConfig[];
  compartments: CompartmentConfig[];
  combinedRestrictions: CombinedCompartmentRestriction[];
  fuelTanks: FuelTankConfig[];
  defaultFuelDensityKgPerL: number;
  fuelTypeLabel: string;
  notes: string;
}

export interface StandardPassengerMasses {
  adult: number;
  child: number;
  infant: number;
}

export interface PassengerZoneLoad {
  zoneId: string;
  adults: number;
  children: number;
  infants: number;
  individualMasses: number[];
}

export interface CompartmentLoad {
  compartmentId: string;
  mass: number;
}

export interface FuelTankLoad {
  tankId: string;
  mass: number;
  customMomentOverride: number | null;
}

export interface MassBalanceRecord {
  id: string;
  flightId: string;
  departureIcao: string;
  destinationIcao: string;
  config: AircraftMassBalanceConfig;
  passengerMassMode: PassengerMassMode;
  standardPassengerMasses: StandardPassengerMasses;
  passengerLoads: PassengerZoneLoad[];
  compartmentLoads: CompartmentLoad[];
  fuelDensityKgPerL: number;
  fuelTankLoads: FuelTankLoad[];
  tripFuelBurnMass: number;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface StationCalculationRow {
  id: string;
  group: 'bem' | 'passenger' | 'baggage' | 'cargo' | 'other' | 'fuel';
  name: string;
  detail: string;
  mass: number;
  arm: number | null;
  moment: number | null;
  indexDelta: number | null;
  maxLimit: number | null;
}

export interface CgLimitBounds {
  fwd: number;
  aft: number;
}

export interface AssessmentDetailItem {
  id: string;
  parameter: string;
  calculatedDisplay: string;
  limitDisplay: string;
  marginDisplay: string;
  utilisationDisplay: string;
  status: ParameterStatus;
  note?: string;
}

export interface MassBalanceAssessment {
  outcome: AssessmentOutcome;
  label: string;
  headline: string;
  details: AssessmentDetailItem[];
  recommendations: string[];
  missingItems: string[];
}

export interface MassBalanceCalculationResult {
  totalAdults: number;
  totalChildren: number;
  totalInfants: number;
  totalOccupiedSeats: number;
  totalPassengerMass: number;
  totalPassengerMoment: number | null;
  totalBaggageMass: number;
  totalBaggageMoment: number | null;
  totalCargoMass: number;
  totalCargoMoment: number | null;
  totalOtherCargoMass: number;
  totalBaggageAndCargoMass: number;
  totalBaggageAndCargoMoment: number | null;
  totalPayloadMass: number;
  takeoffFuelMass: number;
  takeoffFuelVolumeL: number;
  takeoffFuelMoment: number | null;
  tripFuelBurnMass: number;
  landingFuelMass: number;
  bem: number | null;
  bemMoment: number | null;
  zfm: number | null;
  zfmMoment: number | null;
  zfmCg: number | null;
  zfmMacPct: number | null;
  zfmIndex: number | null;
  zfmCgBounds: CgLimitBounds | null;
  tom: number | null;
  tomMoment: number | null;
  tomCg: number | null;
  tomMacPct: number | null;
  tomIndex: number | null;
  tomCgBounds: CgLimitBounds | null;
  lm: number | null;
  lmMoment: number | null;
  lmCg: number | null;
  lmMacPct: number | null;
  lmIndex: number | null;
  lmCgBounds: CgLimitBounds | null;
  stationRows: StationCalculationRow[];
  assessment: MassBalanceAssessment;
}
